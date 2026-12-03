// Bangladesh: 8 divisions and their 64 districts (English spellings used by the government portal).
// A copy lives in client/src/bd-locations.js; server/test checks that both stay the same.
export const DIVISIONS = {
  Dhaka: ['Dhaka', 'Faridpur', 'Gazipur', 'Gopalganj', 'Kishoreganj', 'Madaripur', 'Manikganj', 'Munshiganj', 'Narayanganj', 'Narsingdi', 'Rajbari', 'Shariatpur', 'Tangail'],
  Chattogram: ['Bandarban', 'Brahmanbaria', 'Chandpur', 'Chattogram', "Cox's Bazar", 'Cumilla', 'Feni', 'Khagrachhari', 'Lakshmipur', 'Noakhali', 'Rangamati'],
  Rajshahi: ['Bogura', 'Chapainawabganj', 'Joypurhat', 'Naogaon', 'Natore', 'Pabna', 'Rajshahi', 'Sirajganj'],
  Khulna: ['Bagerhat', 'Chuadanga', 'Jashore', 'Jhenaidah', 'Khulna', 'Kushtia', 'Magura', 'Meherpur', 'Narail', 'Satkhira'],
  Barishal: ['Barguna', 'Barishal', 'Bhola', 'Jhalokati', 'Patuakhali', 'Pirojpur'],
  Sylhet: ['Habiganj', 'Moulvibazar', 'Sunamganj', 'Sylhet'],
  Rangpur: ['Dinajpur', 'Gaibandha', 'Kurigram', 'Lalmonirhat', 'Nilphamari', 'Panchagarh', 'Rangpur', 'Thakurgaon'],
  Mymensingh: ['Jamalpur', 'Mymensingh', 'Netrokona', 'Sherpur'],
};

// Delivery charge zone: "inside Dhaka" means Dhaka district; everything else is "outside Dhaka"
export const areaOf = (district) => (district === 'Dhaka' ? 'inside_dhaka' : 'outside_dhaka');

// Bangladeshi mobile number: 01 + operator digit 3-9 + 8 digits (spaces/dashes and a +88 prefix are allowed when typing)
export const normalizePhone = (v) => String(v || '').replace(/[\s-]/g, '').replace(/^\+?88(?=01)/, '');
export const isBdMobile = (v) => /^01[3-9]\d{8}$/.test(normalizePhone(v));
