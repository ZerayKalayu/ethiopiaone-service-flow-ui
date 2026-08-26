import { StatusLabelPipe } from './status-label.pipe';

describe('StatusLabelPipe', () => {
  let pipe: StatusLabelPipe;

  beforeEach(() => {
    pipe = new StatusLabelPipe();
  });

  it('converts snake_case to title case', () => {
    expect(pipe.transform('UNDER_REVIEW')).toBe('Under Review');
    expect(pipe.transform('RECEIVED')).toBe('Received');
  });

  it('handles empty and undefined values', () => {
    expect(pipe.transform('')).toBe('');
    expect(pipe.transform(undefined)).toBe('');
    expect(pipe.transform(null)).toBe('');
  });

  it('lowercases single words', () => {
    expect(pipe.transform('APPROVED')).toBe('Approved');
  });
});
