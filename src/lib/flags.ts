/**
 * Testing switches. Each one is meant to be turned off before LuvBank opens to the public.
 *
 * CONCIERGE_FOR_EVERYONE: the Concierge is in the Vault for every account, paired or not,
 * so it can be tried during testing. Single, dating and starting-again accounts see a note
 * that it won't be open to them at launch. Set to false to make it couples-only again.
 */
export const CONCIERGE_FOR_EVERYONE = true

/**
 * REVIEW_LINKS: shows a "Preview: LuvBank for churches" link at the bottom of the sign-up page and in
 * the preview bar, opening the clickable church review build at /faith. Set to false before launch.
 */
export const REVIEW_LINKS = true
