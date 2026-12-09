import {formatTime, parseTime} from './timepicker.time';

describe('parseTime', () => {
  it('understands the usual ways of typing a time', () => {
    expect(parseTime('9')).toBe('09:00');
    expect(parseTime('930')).toBe('09:30');
    expect(parseTime('0930')).toBe('09:30');
    expect(parseTime('9:5')).toBe('09:05');
    expect(parseTime('14h')).toBe('14:00');
    expect(parseTime('14.30')).toBe('14:30');
    expect(parseTime('14:30:59')).toBe('14:30');
    expect(formatTime(0, 0)).toBe('00:00');
  });

  it('rejects what is not a time', () => {
    for (const text of ['', 'abc', '24:00', '12:60', '12345', null, undefined]) {
      expect(parseTime(text)).toBeNull();
    }
  });
});
