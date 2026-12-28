/**
 * Example: validate a registration form with the Zod schemas from
 * `@mohmad-dev/egypt-id-js/zod` (requires `zod` to be installed).
 *
 * The schema outputs the normalized 14-digit ID, so Arabic-Indic input
 * is stored canonically. All IDs below are synthetic.
 *
 * Run after `npm run build`:  node examples/zod-form.mjs
 */
import { z } from 'zod';
import { egyptIdInfoSchema, egyptIdSchema } from '@mohmad-dev/egypt-id-js/zod';

const registrationSchema = z.object({
  name: z.string().min(2),
  nationalId: egyptIdSchema({ minAge: 18, lang: 'ar' }),
});

// Arabic-Indic digits in, normalized ID out.
console.log(
  registrationSchema.parse({ name: 'Mona', nationalId: '٢٩٩٠١١٥٠١٠١٢٣٤' }),
);
// { name: 'Mona', nationalId: '29901150101234' }

// Invalid input: Arabic message + stable code in params.egyptIdCode.
const bad = registrationSchema.safeParse({ name: 'Mona', nationalId: '123' });
if (!bad.success) {
  for (const issue of bad.error.issues) {
    console.log(issue.path.join('.'), issue.params?.egyptIdCode, '-', issue.message);
  }
  // nationalId invalid-length - يجب أن يكون الرقم القومي 14 رقماً.
}

// Need the parsed details instead of the string? Use the info schema.
console.log(egyptIdInfoSchema().parse('29901150101234'));
// { id: '29901150101234', birthDate: '1999-01-15', century: 1900,
//   governorateCode: '01', governorateAr: 'القاهرة',
//   governorateEn: 'Cairo', gender: 'male', age: ... }
