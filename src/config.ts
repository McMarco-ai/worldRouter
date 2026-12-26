/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  YOUR AFFILIATE IDs: this is the only file you need to edit to get paid.
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *  Every outbound link and widget on the site is built from these values.
 *  Leave a value empty ('') and its links still work, but they earn nothing.
 *  In `npm run dev` a yellow banner lists any IDs that are still missing.
 *
 *  These IDs appear in public URLs anyway, so they are not secrets.
 */
export const config = {
  siteName: 'WorldRouter',

  /**
   * The public address of the site once it is live, without a trailing slash,
   * e.g. 'https://worldrouter.com'. Needed for the sitemap and for Google to
   * index the destination pages properly. Leave empty until you have a domain.
   */
  siteUrl: 'https://worldrouter.pt',

  /** Shown on the outbound links as a campaign/label so you can tell this site's sales apart. */
  campaign: 'worldrouter',

  getYourGuide: {
    /** Partner portal → Account details. Example: 'ABCD1234'. */
    partnerId: 'XNELZNN',
    /** Language of the embedded activity widget, e.g. 'en-US', 'es-ES', 'de-DE'. */
    locale: 'en-US',
    /** How many activities the widget shows in the globe's side panel. */
    widgetItems: 4,
    /** How many activities the widget shows on full destination pages. */
    pageWidgetItems: 9,
  },

  booking: {
    /** Booking.com Affiliate Partner ID (the `aid` number), e.g. '1234567'. */
    aid: '',
    lang: 'en-us',
    currency: 'USD',
    /**
     * Joined Booking.com through Travelpayouts instead of directly?
     * Put the Booking.com program ID from your Travelpayouts dashboard here and
     * hotel links will be routed through Travelpayouts with your marker.
     */
    travelpayoutsProgramId: '',
  },

  travelpayouts: {
    /** Travelpayouts → Profile → Partner ID (formerly "marker"), e.g. '123456'. */
    marker: '817966',
    /** Optional: the project/traffic-source ID ("trs") from Travelpayouts. */
    trs: '625015',
    /** Aviasales program ID inside Travelpayouts (4114 is Aviasales). */
    aviasalesProgramId: '4114',
    /** Which Aviasales site to send people to. */
    aviasalesHost: 'www.aviasales.com',
    /** Language for place autocomplete in search and the flights form. */
    locale: 'en',
    /** Yesim eSIM program ID inside Travelpayouts (5998 is Yesim): the main eSIM button. */
    yesimProgramId: '5998',
    /** Airalo eSIM program ID inside Travelpayouts (8310 is Airalo): the secondary eSIM link. */
    airaloProgramId: '8310',
    /** Kiwitaxi program ID inside Travelpayouts (647 is Kiwitaxi): airport transfers. */
    kiwitaxiProgramId: '647',
    /** Klook program ID inside Travelpayouts (4110 is Klook): activities in Asia and Oceania. */
    klookProgramId: '4110',
    /** Tiqets program ID inside Travelpayouts (2074 is Tiqets): museum and attraction tickets. */
    tiqetsProgramId: '2074',
  },
};

export type Config = typeof config;
