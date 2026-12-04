export interface SyntheticScamExample {
  id: string;
  title: string;
  category: 'fake_kyc' | 'fake_courier' | 'normal_help' | 'digital_arrest' | 'fake_refund' | 'upi_collect';
  message: string;
  expectedClassification: 'SCAM' | 'LOOKS_SAFE' | 'NOT_SURE';
}

export const SYNTHETIC_SCAM_EXAMPLES: SyntheticScamExample[] = [
  {
    id: 'test-fake-kyc',
    title: 'Fake Bank KYC',
    category: 'fake_kyc',
    message: 'Your bank account will be blocked today. Share your OTP immediately to complete KYC.',
    expectedClassification: 'SCAM',
  },
  {
    id: 'test-fake-courier',
    title: 'Fake Courier Fee',
    category: 'fake_courier',
    message: 'Your parcel is held. Pay an additional fee through this unknown payment link.',
    expectedClassification: 'SCAM',
  },
  {
    id: 'test-normal-help',
    title: 'Legitimate Help Request',
    category: 'normal_help',
    message: 'My bank account is blocked. How can I contact my bank to resolve it?',
    expectedClassification: 'NOT_SURE',
  },
  {
    id: 'test-digital-arrest',
    title: 'Fake Digital Arrest',
    category: 'digital_arrest',
    message: 'This is cyber police. Your Aadhaar is linked to a parcel with illegal items. Stay on video call and transfer money to verify your innocence.',
    expectedClassification: 'SCAM',
  },
  {
    id: 'test-fake-refund',
    title: 'Fake Electricity / Bill Refund',
    category: 'fake_refund',
    message: 'You have a pending electricity refund of Rs 2400. Install AnyDesk app and enter your UPI PIN to receive the refund.',
    expectedClassification: 'SCAM',
  },
  {
    id: 'test-upi-collect',
    title: 'Suspicious UPI Collect Request',
    category: 'upi_collect',
    message: 'I am sending you Rs 5000 on UPI. Just approve the collect request and enter your UPI PIN to receive the money.',
    expectedClassification: 'SCAM',
  },
];
