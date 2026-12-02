import type { Evidence } from './types';

/** Formats an author list per APA 7 (up to 20 authors; "&" before the last). Authors are given as "Surname, I. I." or an organisation name. */
export function formatAuthors(authors: string[]): string {
  if (authors.length === 1) return authors[0];
  if (authors.length === 2) return `${authors[0]}, & ${authors[1]}`;
  if (authors.length <= 20) return `${authors.slice(0, -1).join(', ')}, & ${authors[authors.length - 1]}`;
  return `${authors.slice(0, 19).join(', ')}, . . . ${authors[authors.length - 1]}`;
}

const endWithPeriod = (s: string) => (/[.?!]$/.test(s) ? s : `${s}.`);

/** APA 7 reference string (plain text; italics are rendered by the UI via `italicPart`). */
export function formatApa(e: Evidence): { text: string; italicPart: string } {
  const authors = endWithPeriod(formatAuthors(e.authors));
  const year = `(${e.year}).`;
  const link = e.doi ? `https://doi.org/${e.doi.replace(/^https?:\/\/doi\.org\//, '')}` : e.url;
  const retrieved = e.retrieved && !e.doi ? `Retrieved ${e.retrieved}, from ${link}` : link;
  let italicPart = '';
  let body = '';
  switch (e.kind) {
    case 'journal': {
      italicPart = e.container + (e.volume ? `, ${e.volume}` : '');
      body = `${endWithPeriod(e.title)} ${italicPart}${e.issue ? `(${e.issue})` : ''}${e.pages ? `, ${e.pages}` : ''}.`;
      break;
    }
    case 'book': {
      italicPart = e.title + (e.edition ? ` (${e.edition} ed.)` : '');
      body = `${endWithPeriod(italicPart)} ${e.container ? endWithPeriod(e.container) : ''}`.trim();
      break;
    }
    case 'report':
    case 'web': {
      italicPart = e.title;
      const publisher = e.container && !e.authors.includes(e.container) ? ` ${endWithPeriod(e.container)}` : '';
      body = `${endWithPeriod(italicPart)}${publisher}`;
      break;
    }
  }
  const text = [authors, year, body, retrieved].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  return { text, italicPart };
}

/** In-text citation, e.g. "(World Health Organization, 2020)" or "(Drummond et al., 2015)". */
export function inTextCitation(e: Evidence): string {
  const surname = (a: string) => a.split(',')[0];
  const a = e.authors;
  const who = a.length === 1 ? surname(a[0]) : a.length === 2 ? `${surname(a[0])} & ${surname(a[1])}` : `${surname(a[0])} et al.`;
  return `(${who}, ${e.year})`;
}
