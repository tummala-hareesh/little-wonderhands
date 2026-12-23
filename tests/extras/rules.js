// Shared by the extras tests.
/** Things small enough to choke on (fit through a toilet-paper roll; Caring for Kids / Health Canada), or found outside. */
const SMALL_PARTS = /bottle.?caps?|buttons?\b|pebbles?|sequins?|\bbeads?\b|dried beans?|marbles?|\bcoins?\b|found and washed/i;
/** Sites a grown-ups page may cite. Each cited page was opened and checked first (owner allowed sources 2026-12-17). */
const REFERENCE_HOSTS = [
  "themontessorinotebook.com", "familymath.stanford.edu", "media-002-ca.cdn.govstack.com", "www.cmu.edu",
  "montessorimom.com", "carleton.ca", "www.aboutkidshealth.ca", "parachute.ca", "ontariosciencecentre.ca",
  "www.birdscanada.org", "wow.osu.edu", "www.montessorialbum.com", "cangeoeducation.ca",
  "extension.purdue.edu", "preschoolmath.stanford.edu", "dreme.stanford.edu", "cdn.vanderbilt.edu",
  "extension.psu.edu", "caringforkids.cps.ca",
  "files.consumerfinance.gov", "www.canada.ca",
  "arocha.ca", "blog.ontarioparks.ca", "blog.doublehelix.csiro.au", "www.nasa.gov",
];
module.exports = { SMALL_PARTS, REFERENCE_HOSTS };
