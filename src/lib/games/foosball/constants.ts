// Rod Rage: the table's measurements and tuning, shared by the physics (browser and server), the
// bots, the controls and the drawing. Units are the table's own: x runs from Blue's goal line (0)
// to Red's (FW), y from the far wall (0) to the near one (FH).

export const FW = 860;
export const FH = 460;
export const BALL_R = 9;
/** Goal mouth (width across the table) and how deep the pocket behind it is. */
export const GOAL_W = 156;
export const GOAL_D = 30;
/** The ramps across the four corners. */
export const CORNER = 34;
/** Rods sit this high; a figure's foot reaches this far below its rod. */
export const ROD_H = 40;
export const LEG = 40;
/** Half the foot's thickness (along x) and width (along y). */
export const FOOT_HX = 6;
export const FOOT_HY = 9;
/** A foot swung higher than this lets the ball pass under it. */
export const PASS_UNDER = 15;

export const TICK = 1 / 60;
export const SUBSTEPS = 4;
export const WIN_GOALS = 8;

export const ROD_SPEED = 540;
export const ROD_ACCEL = 7000;
/** Seconds of holding the kick to reach full power. */
export const CHARGE_TIME = 0.8;
/** How fast the angle of a trapped ball's shot swings across (-1 … 1): the other side can see it coming. */
export const AIM_RATE = 3.5;
/** Seconds a ball may be held (trapped) before it pops loose. */
export const HOLD_LIMIT = 6;
export const MAX_SPEED = 2100;
export const MAX_SPIN = 70;
/** How hard side spin curves the ball's path. */
export const CURVE = 0.012;

/** 0 = Blue (defends x = 0, attacks right), 1 = Red. */
export type Team = 0 | 1;
export const attackDir = (t: Team) => (t == 0 ? 1 : -1);
export type Role = 'gk' | 'def' | 'mid' | 'atk';
export interface RodDef {
	team: Team;
	role: Role;
	x: number;
	/** Where its figures stand, measured from the rod's middle. */
	men: number[];
	/** How far the rod slides either way. */
	travel: number;
}

const MEN: Record<Role, number[]> = { gk: [0], def: [-80, 80], mid: [-172, -86, 0, 86, 172], atk: [-124, 0, 124] };
const TRAVEL: Record<Role, number> = { gk: 100, def: 136, mid: 44, atk: 92 };
// A real table's order, from Blue's goal to Red's.
const ORDER: [Team, Role][] = [
	[0, 'gk'],
	[0, 'def'],
	[1, 'atk'],
	[0, 'mid'],
	[1, 'mid'],
	[0, 'atk'],
	[1, 'def'],
	[1, 'gk']
];
export const RODS: RodDef[] = ORDER.map(([team, role], i) => ({ team, role, x: (FW * (i + 0.5)) / ORDER.length, men: MEN[role], travel: TRAVEL[role] }));
/** Each team's rods from its own goal forwards: goalie, defence, midfield, attack. */
export const TEAM_RODS: [number[], number[]] = [
	[0, 1, 3, 5],
	[7, 6, 4, 2]
];
export const ROLE_NAME: Record<Role, string> = { gk: 'Goalie', def: 'Defence', mid: 'Midfield', atk: 'Attack' };
export const TEAM_NAME = ['Blue', 'Red'] as const;
export const TEAM_COLOR = ['#3b82f6', '#ef4444'] as const;

export type ItemKind = 'fire' | 'ice' | 'magnet' | 'giant' | 'turbo' | 'shield' | 'multi' | 'wide';
export const ITEMS: Record<ItemKind, { name: string; icon: string; color: string; secs: number; desc: string }> = {
	fire: { name: 'Fireball', icon: '🔥', color: '#f97316', secs: 10, desc: 'Your next kick is a blazing shot that can’t be trapped.' },
	ice: { name: 'Freeze', icon: '❄️', color: '#38bdf8', secs: 2.5, desc: 'The other team’s rods freeze solid.' },
	magnet: { name: 'Magnet', icon: '🧲', color: '#e11d48', secs: 8, desc: 'Your players pull the ball in.' },
	giant: { name: 'Big Boots', icon: '🥾', color: '#a16207', secs: 9, desc: 'Your players’ feet grow wide.' },
	turbo: { name: 'Turbo', icon: '⚡', color: '#facc15', secs: 9, desc: 'Faster rods and harder shots.' },
	shield: { name: 'Goal Guard', icon: '🛡️', color: '#22c55e', secs: 7, desc: 'A log sweeps across your goal mouth.' },
	multi: { name: 'Multiball', icon: '⚽', color: '#f8fafc', secs: 0, desc: 'Two more balls hit the table.' },
	wide: { name: 'Wide Goal', icon: '🥅', color: '#c084fc', secs: 8, desc: 'The other team’s goal gets wider.' }
};
export const ITEM_KINDS = Object.keys(ITEMS) as ItemKind[];
export const ITEM_R = 15;
