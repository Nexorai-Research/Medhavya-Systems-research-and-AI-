/**
 * Background clips for hero sections, keyed by product slug. `hd` is the clip that is always used; `uhd` is an
 * optional higher-resolution master fetched only on very large, fast displays (none is shipped now) — see HeroVideoLayer.
 *
 * Source: free-licence footage from Pexels (https://www.pexels.com/license/); Agro360AI uses a Mixkit clip (https://mixkit.co/license/).
 * Budget: clips are muted, 1280 px wide, 24 fps H.264 of ~0.3-5 MB each (no 4K masters are shipped; `uhd` is optional).
 */
export interface HeroVideoSource {
  hd: string;
  uhd?: string;
}

/**
 * Hover clips for the home page's category cards, by category slug. They reuse the product hero files (already
 * cached by the hero) except agriculture, which has its own small clip (the supplied Agro360AI clip is not reused).
 */
export const categoryVideos: Record<string, string> = {
  agriculture: "/videos/categories/agriculture.mp4",
  "retail-business": "/videos/heroes/manage-hd.mp4",
  "ai-automation": "/videos/heroes/autoflow-hd.mp4",
  "financial-intelligence": "/videos/heroes/finsight-hd.mp4",
  enterprise: "/videos/heroes/erp-hd.mp4",
  education: "/videos/heroes/edusphere-hd.mp4",
  healthcare: "/videos/heroes/mediai-hd.mp4",
  other: "/videos/heroes/logitrack-loop-hd.mp4",
};

export const heroVideos: Record<string, HeroVideoSource> = {
  "medhavya-agro": { hd: "/videos/heroes/agro-loop-hd.mp4" }, // green crop field,
  mediai: { hd: "/videos/heroes/mediai-hd.mp4" }, // doctor reading an X-ray
  "medhavya-crm": { hd: "/videos/heroes/crm-hd.mp4" }, // employee presenting ideas
  "medhavya-manage": { hd: "/videos/heroes/manage-hd.mp4" }, // retail market interior
  "medhavya-autoflow": { hd: "/videos/heroes/autoflow-hd.mp4" }, // industrial robotics
  "medhavya-finsight": { hd: "/videos/heroes/finsight-hd.mp4" }, // financial market charts
  "medhavya-erp": { hd: "/videos/heroes/erp-hd.mp4" }, // skyscraper facade
  "medhavya-edusphere": { hd: "/videos/heroes/edusphere-hd.mp4" }, // classroom
  "medhavya-logitrack": { hd: "/videos/heroes/logitrack-loop-hd.mp4" }, // shipping containers and trucks
};
