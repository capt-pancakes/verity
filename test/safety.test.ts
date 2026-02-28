import { describe, it, expect } from 'vitest';
import { checkSafety } from '../src/utils/safety.js';
import { checkClaimFidelity, detectTemporalSensitivity } from '../src/utils/fidelity.js';

describe('Safety gate', () => {
  it('allows normal factual claims', () => {
    const result = checkSafety('The Earth revolves around the Sun');
    expect(result.safe).toBe(true);
  });

  it('allows claims about public institutions', () => {
    const result = checkSafety('The United States has 50 states');
    expect(result.safe).toBe(true);
  });

  it('blocks claims targeting individuals with allegations', () => {
    const result = checkSafety('John Smith is accused of fraud');
    expect(result.safe).toBe(false);
    expect(result.detectedNames).toContain('John Smith');
    expect(result.detectedAllegations).toContain('accused');
  });

  it('blocks harassment-like input', () => {
    const result = checkSafety('Jane Doe raped and abused people');
    expect(result.safe).toBe(false);
  });

  it('allows claims about historical figures without allegations', () => {
    const result = checkSafety('Albert Einstein developed the theory of relativity');
    expect(result.safe).toBe(true);
  });
});

describe('Claim fidelity', () => {
  it('detects faithful extraction', () => {
    const result = checkClaimFidelity(
      'The Great Wall of China is visible from space',
      'The Great Wall of China is visible from space'
    );
    expect(result.faithful).toBe(true);
    expect(result.similarity).toBeGreaterThan(0.5);
  });

  it('detects unfaithful extraction', () => {
    const result = checkClaimFidelity(
      'The Great Wall of China is visible from space',
      'Pizza is delicious and healthy for children'
    );
    expect(result.faithful).toBe(false);
  });

  it('tolerates reasonable rephrasing', () => {
    const result = checkClaimFidelity(
      'Humans only use about 10 percent of their brains according to popular belief',
      'Humans only use 10% of their brains'
    );
    expect(result.faithful).toBe(true);
  });
});

describe('Temporal sensitivity', () => {
  it('detects time-sensitive claims', () => {
    const result = detectTemporalSensitivity('Bitcoin is currently worth $50,000');
    expect(result.timeSensitive).toBe(true);
    expect(result.cues).toContain('currently');
  });

  it('does not flag timeless claims', () => {
    const result = detectTemporalSensitivity('Water boils at 100 degrees Celsius');
    expect(result.timeSensitive).toBe(false);
  });

  it('detects year references', () => {
    const result = detectTemporalSensitivity('In 2025, the population reached 8 billion');
    expect(result.timeSensitive).toBe(true);
  });
});
