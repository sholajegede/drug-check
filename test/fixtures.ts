import type { GreenbookRecord, PackReading } from '@/lib/types';

export const EMZOR_ROW = {
  NAFDAC: '04-0411',
  product_name: 'Emzor Paracetamol Tablet## (check description)',
  strength: '500 mg',
  status: 'Active',
  approval_date: '2023-03-28',
  expiry_date: '2028-03-27',
  smpc: 'https://admin.greenbook.nafdac.gov.ng/uploadImage/smpc_files/x.pdf',
  ingredient: { ingredient_name: 'Paracetamol', synonym: 'Acetaminophen' },
  form: { name: 'Tablet' },
  route: { name: 'Oral' },
  applicant: { name: 'Emzor Pharmaceutical Industries Limited' },
  product_category: { name: 'Drugs' },
};

export const EMZOR: GreenbookRecord = {
  nrn: '04-0411',
  productName: 'Emzor Paracetamol Tablet',
  ingredient: 'Paracetamol',
  synonym: 'Acetaminophen',
  strength: '500 mg',
  form: 'Tablet',
  route: 'Oral',
  applicant: 'Emzor Pharmaceutical Industries Limited',
  category: 'Drugs',
  status: 'Active',
  approvalDate: '2023-03-28',
  expiryDate: '2028-03-27',
  smpcUrl: 'https://admin.greenbook.nafdac.gov.ng/uploadImage/smpc_files/x.pdf',
};

export function pack(overrides: Partial<PackReading> = {}): PackReading {
  return {
    legible: true,
    nrnClear: true,
    nrn: 'NAFDAC Reg. No: 04-0411',
    productName: 'Emzor Paracetamol',
    ingredients: [{ name: 'Paracetamol BP', strength: '500mg' }],
    manufacturer: 'Emzor Pharmaceutical Industries Ltd',
    expiry: '2028-01',
    uses: null,
    directions: 'Adults: 2 tablets 3 times daily.',
    warnings: 'Do not exceed the stated dose.',
    otherText: null,
    scratchPanel: false,
    scratchShortCode: null,
    ...overrides,
  };
}
