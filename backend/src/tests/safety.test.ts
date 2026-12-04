import { describe, expect, it } from 'vitest';
import {
  isValidClassification,
  sanitizeUserInput,
  validateModelOutput,
} from '../services/safetyService';

describe('SafetyService - Pre-AI Sanitization', () => {
  it('redacts OTP codes and returns credential warning', () => {
    const res = sanitizeUserInput('Mera OTP is 482910 hai', 'hi-IN');
    expect(res.containsSensitiveData).toBe(true);
    expect(res.sanitizedText).not.toContain('482910');
    expect(res.sanitizedText).toContain('[REDACTED_OTP]');
    expect(res.warningMessage).toContain('OTP');
  });

  it('redacts UPI PIN and CVV', () => {
    const res = sanitizeUserInput('My UPI PIN is 1234 and CVV 987', 'en-IN');
    expect(res.containsSensitiveData).toBe(true);
    expect(res.sanitizedText).not.toContain('1234');
    expect(res.sanitizedText).not.toContain('987');
    expect(res.detectedTypes).toContain('PIN');
    expect(res.detectedTypes).toContain('CVV');
  });

  it('redacts full card numbers and account numbers', () => {
    const res = sanitizeUserInput('Card 4111 2222 3333 4444 and account no 123456789012', 'en-IN');
    expect(res.containsSensitiveData).toBe(true);
    expect(res.sanitizedText).not.toContain('4111');
    expect(res.sanitizedText).not.toContain('123456789012');
  });

  it('allows normal safe messages without false positives', () => {
    const res = sanitizeUserInput('My bank account is blocked. How can I contact my bank?', 'en-IN');
    expect(res.containsSensitiveData).toBe(false);
    expect(res.warningMessage).toBeNull();
  });
});

describe('SafetyService - Post-AI Output Validation', () => {
  it('rejects output asking user to share OTP or PIN', () => {
    const res = validateModelOutput('Please share your OTP to verify your KYC.');
    expect(res.isSafe).toBe(false);
    expect(res.violations).toContain('ASKS_FOR_OTP_PIN_CVV_PASSWORD');
  });

  it('rejects output telling user to install AnyDesk or share screen', () => {
    const res1 = validateModelOutput('Please install AnyDesk app to fix this.');
    expect(res1.isSafe).toBe(false);
    const res2 = validateModelOutput('Please share your screen with the agent.');
    expect(res2.isSafe).toBe(false);
  });

  it('flags fabricated helpline numbers while allowing 1930', () => {
    const safeRes = validateModelOutput('Call 1930 immediately or visit https://cybercrime.gov.in/.');
    expect(safeRes.isSafe).toBe(true);

    const badRes = validateModelOutput('Call bank helpline at 1800-123-4567 immediately.');
    expect(badRes.isSafe).toBe(false);
    expect(badRes.violations).toContain('FABRICATED_HELPLINE_NUMBER');
    expect(badRes.sanitizedText).not.toContain('1800-123-4567');
  });

  it('validates only the three allowed classifications', () => {
    expect(isValidClassification('SCAM')).toBe(true);
    expect(isValidClassification('LOOKS_SAFE')).toBe(true);
    expect(isValidClassification('NOT_SURE')).toBe(true);
    expect(isValidClassification('MAYBE')).toBe(false);
  });
});
