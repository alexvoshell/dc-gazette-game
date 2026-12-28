/** Shared by the delivery renderer and asset preloader. */
export const NEWSPAPER_SPRITE_URL = '/assets/sprites/props/newspaper/paper.png';

/** The sedan faces right in its source image and is mirrored for oncoming traffic. */
export const TRAFFIC_CAR_SPRITE_URL = '/assets/sprites/props/traffic/sedan.png';

/** Sedan paint variants share the same transparent silhouette. */
export const TRAFFIC_COLOR_URLS = {
  red: '/assets/sprites/props/traffic/sedan-red.png',
  blue: '/assets/sprites/props/traffic/sedan-blue.png',
  white: '/assets/sprites/props/traffic/sedan-white.png',
} as const;

/** Front view for the upper sidewalk, back view for the lower sidewalk. */
export const MAILBOX_SPRITE_URLS = {
  far: '/assets/sprites/props/mailbox/far.png',
  near: '/assets/sprites/props/mailbox/near.png',
} as const;
