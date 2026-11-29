/**
 * The Talent Blitzkrieg institution: its names and facts (brand.json) and its images.
 * Build with VITE_INSTITUTION=talentblitzkrieg.
 *
 *   logo.png                 the full colour logo with white text, for the dark landing page
 *   club-logo-dark.png       the white logo, for the dark theme (the footer)
 *   club-logo-light.png      the black logo, for the light theme (the footer)
 *
 * It has no testimonials, so the landing page leaves that section out. Fill in contactEmail,
 * address and linkedin in brand.json to show them on the landing and contact pages.
 */
import data from './brand.json';
import logo from './logo.png';
import clubLogoDark from './club-logo-dark.png';
import clubLogoLight from './club-logo-light.png';
export default {
  ...data,
  logo,
  clubLogo: { dark: clubLogoDark, light: clubLogoLight },
  testimonials: [],
};

