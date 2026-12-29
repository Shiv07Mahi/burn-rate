import { levelIcon, levelLabel, levelText, months, runwayLevel } from '../format';

export function Runway({ value, tip }: { value: number; tip: string }) {
  const lvl = runwayLevel(value);
  return (
    <div className="tip" tabIndex={0} aria-label={`Runway ${months(value)} months, ${levelLabel[lvl]}. ${tip}`}>
      <div className="text-[11px] uppercase tracking-wider text-dim">Runway</div>
      <div className={`num text-4xl sm:text-5xl font-bold leading-none ${levelText[lvl]}`} data-testid="runway">
        <span aria-hidden="true" className="mr-2 text-2xl align-middle">{levelIcon[lvl]}</span>
        {months(value)}
        <span className="text-base font-normal text-dim"> mo</span>
      </div>
      <div className={`text-xs mt-1 ${levelText[lvl]}`}>{levelLabel[lvl]}</div>
      <div className="tip-body" role="tooltip">{tip}</div>
    </div>
  );
}
