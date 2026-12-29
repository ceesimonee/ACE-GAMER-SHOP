export const categories = [
  'All Games', '2 Players / Co-op', 'Action / Adventure', 'FPS / Shooting',
  'Fighting / Anime', 'Horror / Survival', 'Open World', 'RPG / JRPG',
  'Racing', 'Sports', 'Strategy / Simulation',
];

export const paymentMethods = ['GCash', 'Maya', 'Bank Transfer', 'COD'];
export const blankCustomer = { name: '', facebook_name: '', phone: '', address: '', barangay: '', landmark: '', facebook_profile_url: '' };

export const money = value => `₱${Number(value || 0).toLocaleString('en-PH', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})}`;

export const tierName = tier => ({ light: 'LOW', medium: 'MID', high: 'HIGH' })[tier]
  || String(tier || '').toUpperCase();
