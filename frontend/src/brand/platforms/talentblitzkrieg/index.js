/**
 * The Talent Blitzkrieg platform: its name and wording (brand.json) and its images.
 * Build with VITE_PLATFORM=talentblitzkrieg.
 *
 *   logo.png                 the navy and orange icon (also the source of the favicon and app icons)
 *   logo-color-icon-dark.png the same icon with a white mark, for the dark theme
 *   name-dark.png            the name next to the icon in the dark theme (white text)
 *   name-light.png           the name next to the icon in the light theme (navy text)
 *
 * The product is the same as CodeStats, so the feature screenshots are shared with that platform.
 */
import data from './brand.json';
import logo from './logo.png';
import iconDark from './logo-color-icon-dark.png';
import nameDark from './name-dark.png';
import nameLight from './name-light.png';
import courses from '../codestats/marketing/courses.png';
import practiceArena from '../codestats/marketing/practiceArena.png';
export default {
  ...data,
  logo,
  // The icon (left) and the platform name (right) shown side by side, one picture per theme.
  navbar: { left: { dark: iconDark, light: logo }, right: { dark: nameDark, light: nameLight } },
  screenshots: { courses, practiceArena },
};
