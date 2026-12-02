import { describe, expect, it } from 'vitest';
import { formatApa, formatAuthors, inTextCitation } from '../../src/domain/apa';
import { DEMO_EVIDENCE } from '../../src/data/demo';

const ev = (id: string) => DEMO_EVIDENCE.find((e) => e.id === id)!;

describe('APA 7 formatting', () => {
  it('author lists', () => {
    expect(formatAuthors(['A, B.'])).toBe('A, B.');
    expect(formatAuthors(['A, B.', 'C, D.'])).toBe('A, B., & C, D.');
    expect(formatAuthors(['A, B.', 'C, D.', 'E, F.'])).toBe('A, B., C, D., & E, F.');
    const many = Array.from({ length: 22 }, (_, i) => `N${i}, X.`);
    expect(formatAuthors(many)).toBe(`${many.slice(0, 19).join(', ')}, . . . N21, X.`);
  });
  it('journal article with DOI', () => {
    expect(formatApa(ev('ev-briggs2012')).text).toBe(
      'Briggs, A. H., Weinstein, M. C., Fenwick, E. A. L., Karnon, J., Sculpher, M. J., & Paltiel, A. D. (2012). Model parameter estimation and uncertainty analysis: A report of the ISPOR-SMDM Modeling Good Research Practices Task Force Working Group–6. Medical Decision Making, 32(5), 722–732. https://doi.org/10.1177/0272989X12458348',
    );
    expect(formatApa(ev('ev-briggs2012')).italicPart).toBe('Medical Decision Making, 32');
  });
  it('book with edition', () => {
    expect(formatApa(ev('ev-drummond2015')).text).toBe(
      'Drummond, M. F., Sculpher, M. J., Claxton, K., Stoddart, G. L., & Torrance, G. W. (2015). Methods for the economic evaluation of health care programmes (4th ed.). Oxford University Press.',
    );
  });
  it('report whose publisher is the author omits the publisher', () => {
    expect(formatApa(ev('ev-who-pa2020')).text).toBe(
      'World Health Organization. (2020). WHO guidelines on physical activity and sedentary behaviour. https://www.who.int/publications/i/item/9789240015128',
    );
  });
  it('in-text citations', () => {
    expect(inTextCitation(ev('ev-who-pa2020'))).toBe('(World Health Organization, 2020)');
    expect(inTextCitation(ev('ev-drummond2015'))).toBe('(Drummond et al., 2015)');
    expect(inTextCitation({ ...ev('ev-drummond2015'), authors: ['Smith, J.', 'Lee, K.'] })).toBe('(Smith & Lee, 2015)');
  });
});
