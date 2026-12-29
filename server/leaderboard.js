"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MemoryStore = exports.metaKey = exports.lbKey = exports.HttpError = exports.TOP_N = exports.TTL_SECONDS = void 0;
exports.validNickname = validNickname;
exports.parseBody = parseBody;
exports.submit = submit;
exports.leaderboard = leaderboard;
// Leaderboard logic, independent of Redis so it can be tested with an
// in-memory store. The server never trusts a score from the client: it
// replays the seed and decision list with the same engine.
const engine_1 = require("../src/engine");
exports.TTL_SECONDS = 90 * 24 * 3600;
exports.TOP_N = 50;
const NICK = /^[A-Za-z0-9_]{3,16}$/;
const BLOCKLIST = ['fuck', 'shit', 'cunt', 'nigg', 'fag', 'rape', 'nazi', 'hitler', 'bitch', 'whore', 'slut', 'retard', 'porn', 'penis', 'vagina', 'admin', 'claude', 'anthropic'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
class HttpError extends Error {
    status;
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}
exports.HttpError = HttpError;
const lbKey = (date) => `lb:${date}`;
exports.lbKey = lbKey;
const metaKey = (date) => `lbmeta:${date}`;
exports.metaKey = metaKey;
function validNickname(n) {
    if (typeof n !== 'string' || !NICK.test(n))
        return false;
    const low = n.toLowerCase().replace(/_/g, '');
    return !BLOCKLIST.some((b) => low.includes(b));
}
function parseBody(raw) {
    if (!raw || typeof raw !== 'object')
        throw new HttpError(400, 'Expected a JSON body');
    const b = raw;
    if (typeof b.seed !== 'string' || b.seed.length > 40)
        throw new HttpError(400, 'Bad seed');
    if (!validNickname(b.nickname))
        throw new HttpError(400, 'Nicknames are 3 to 16 letters, numbers or underscores, and must be clean');
    if (typeof b.deviceId !== 'string' || !/^[A-Za-z0-9-]{8,64}$/.test(b.deviceId))
        throw new HttpError(400, 'Bad device id');
    if (!Array.isArray(b.decisions) || b.decisions.length === 0 || b.decisions.length > 36)
        throw new HttpError(400, 'Bad decision list');
    const decisions = b.decisions.map((d) => {
        if (!d || typeof d !== 'object')
            throw new HttpError(400, 'Bad decision');
        const x = d;
        if (!Array.isArray(x.moves) || x.moves.length > 2 || !x.moves.every((m) => typeof m === 'string' && engine_1.MOVE_IDS.includes(m)))
            throw new HttpError(400, 'Bad moves');
        const out = { moves: x.moves };
        if (x.event !== undefined && x.event !== null) {
            if (x.event !== 'A' && x.event !== 'B')
                throw new HttpError(400, 'Bad event choice');
            out.event = x.event;
        }
        if (x.sheet !== undefined && x.sheet !== null) {
            if (typeof x.sheet !== 'number' || !Number.isInteger(x.sheet) || x.sheet < -1 || x.sheet > 2)
                throw new HttpError(400, 'Bad term sheet choice');
            out.sheet = x.sheet;
        }
        return out;
    });
    return { seed: b.seed, decisions, nickname: b.nickname, deviceId: b.deviceId };
}
const isoDay = (now, offsetDays = 0) => new Date(now.getTime() + offsetDays * 86_400_000).toISOString().slice(0, 10);
async function submit(store, raw, ip, now = new Date()) {
    const body = parseBody(raw);
    if (!(await store.allow(`rl:dev:${body.deviceId}`, 10, 3600)))
        throw new HttpError(429, 'Too many submits from this device. Try again in an hour.');
    if (!(await store.allow(`rl:ip:${ip}`, 30, 3600)))
        throw new HttpError(429, 'Too many submits from this network. Try again in an hour.');
    const date = (0, engine_1.seedDate)(body.seed);
    // Today in UTC, or yesterday for runs that finish just after midnight.
    if (!date || (body.seed !== (0, engine_1.dailySeed)(isoDay(now)) && body.seed !== (0, engine_1.dailySeed)(isoDay(now, -1)))) {
        throw new HttpError(400, 'Only today\'s daily company can be ranked');
    }
    let played;
    try {
        played = (0, engine_1.playGame)(body.seed, body.decisions);
    }
    catch (e) {
        if (e instanceof engine_1.IllegalDecision)
            throw new HttpError(422, `Replay rejected: ${e.message}`);
        throw e;
    }
    if (!played.final.over)
        throw new HttpError(422, 'Replay rejected: the game is not finished');
    const r = (0, engine_1.finalize)(played.final);
    const key = (0, exports.lbKey)(date);
    const added = await store.zaddNx(key, r.rankScore, body.deviceId);
    if (added) {
        const meta = {
            nickname: body.nickname,
            outcome: r.outcome,
            payout: Math.round(r.founderPayout),
            month: r.deathMonth ?? r.monthsSurvived,
            peakMrr: Math.round(r.peakMrr),
        };
        await store.hset((0, exports.metaKey)(date), body.deviceId, JSON.stringify(meta));
        await store.expire(key, exports.TTL_SECONDS);
        await store.expire((0, exports.metaKey)(date), exports.TTL_SECONDS);
    }
    const { rank, total, percentile } = await rankOf(store, date, body.deviceId);
    return { ok: true, rank: rank ?? 0, total, percentile, alreadySubmitted: !added, outcome: r.outcome, payout: Math.round(r.founderPayout) };
}
async function rankOf(store, date, device) {
    const [r, total] = await Promise.all([store.zrevrank((0, exports.lbKey)(date), device), store.zcard((0, exports.lbKey)(date))]);
    if (r === null)
        return { rank: null, total, percentile: 0 };
    const rank = r + 1;
    return { rank, total, percentile: total > 0 ? ((total - rank) / total) * 100 : 0 };
}
async function leaderboard(store, date, device) {
    if (typeof date !== 'string' || !DATE.test(date))
        throw new HttpError(400, 'date must be YYYY-MM-DD');
    const top = await store.zrevrange((0, exports.lbKey)(date), 0, exports.TOP_N - 1);
    const metas = top.length ? await store.hmget((0, exports.metaKey)(date), top.map((t) => t.member)) : [];
    const dev = typeof device === 'string' ? device : '';
    const rows = top.map((t, i) => {
        const m = parseMeta(metas[i]);
        return { ...m, rank: i + 1, you: t.member === dev || undefined };
    });
    const me = dev ? await rankOf(store, date, dev) : null;
    return {
        date,
        total: await store.zcard((0, exports.lbKey)(date)),
        top: rows,
        you: me && me.rank ? { rank: me.rank, percentile: me.percentile } : null,
    };
}
function parseMeta(raw) {
    const fallback = { nickname: 'anonymous', outcome: 'dead', payout: 0, month: 0, peakMrr: 0 };
    if (!raw)
        return fallback;
    if (typeof raw === 'object')
        return { ...fallback, ...raw };
    try {
        return { ...fallback, ...JSON.parse(String(raw)) };
    }
    catch {
        return fallback;
    }
}
/** In-memory store for tests and local development without Redis. */
class MemoryStore {
    z = new Map();
    h = new Map();
    counts = new Map();
    async zaddNx(key, score, member) {
        const m = this.z.get(key) ?? new Map();
        this.z.set(key, m);
        if (m.has(member))
            return false;
        m.set(member, score);
        return true;
    }
    sorted(key) {
        return [...(this.z.get(key) ?? new Map()).entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1));
    }
    async zrevrank(key, member) {
        const i = this.sorted(key).findIndex(([m]) => m === member);
        return i < 0 ? null : i;
    }
    async zcard(key) {
        return this.z.get(key)?.size ?? 0;
    }
    async zrevrange(key, start, stop) {
        return this.sorted(key).slice(start, stop + 1).map(([member, score]) => ({ member, score }));
    }
    async hset(key, field, value) {
        const m = this.h.get(key) ?? new Map();
        m.set(field, value);
        this.h.set(key, m);
    }
    async hmget(key, fields) {
        const m = this.h.get(key);
        return fields.map((f) => m?.get(f) ?? null);
    }
    async expire() { }
    async allow(bucket, limit) {
        const n = (this.counts.get(bucket) ?? 0) + 1;
        this.counts.set(bucket, n);
        return n <= limit;
    }
}
exports.MemoryStore = MemoryStore;
