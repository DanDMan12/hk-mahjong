// Learning tools, menus and secondary screens. (Filled out in task 14.)
export const homeScreen = (canResume, settings) => `<div class="home">
  <h1>HK Mahjong <span>香港麻雀</span></h1>
  <p class="sub">Learn Hong Kong mahjong against three bots.</p>
  <div class="seg" role="group" aria-label="Bot difficulty">${['easy', 'normal', 'hard'].map(l =>
    `<button class="btn ${settings.botLevel === l ? 'on' : ''}" data-act="level" data-level="${l}">${l[0].toUpperCase() + l.slice(1)}</button>`).join('')}</div>
  <button class="btn primary big" data-act="new" data-mode="practice">New Practice game</button>
  <button class="btn big" data-act="new" data-mode="real">New Real game</button>
  ${canResume ? '<button class="btn big" data-act="resume">Resume game</button>' : ''}
</div>`;
export const screen = () => '';
export const toolbar = () => '';
export const coachWarning = () => null;
export const countMistakes = () => 0;
export const dangerMap = () => ({});
export const helpDialog = () => '';
export const reviewDialog = () => '';
export const coachDialog = () => '';
export const buildReview = () => null;
export const onAction = () => {};
export const installTileNames = () => {};
