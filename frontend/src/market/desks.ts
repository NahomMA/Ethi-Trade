/**
 * Who trades in the simulation. The house names follow the Ethiopian coffee
 * ceremony: abol, tona and bereka are its three rounds, jebena is the pot.
 */
export const DESKS = [
  { name: 'Merkato Retail', nameAm: 'መርካቶ', role: 'Small investors placing and cancelling orders', roleAm: 'ትዕዛዝ የሚሰጡና የሚሰርዙ አነስተኛ ባለሀብቶች' },
  { name: 'Abol Markets', nameAm: 'አቦል', role: 'Market maker: quotes both sides, earns the spread', roleAm: 'በሁለቱም በኩል ዋጋ ያቀርባል፤ ከልዩነቱ ያተርፋል' },
  { name: 'Tona Momentum', nameAm: 'ቶና', role: 'Buys what is rising, sells what is falling', roleAm: 'የሚጨምረውን ይገዛል፤ የሚቀንሰውን ይሸጣል' },
  { name: 'Bereka Value', nameAm: 'በረካ', role: 'Buys below fair value, sells above it', roleAm: 'ከተገቢ ዋጋ በታች ይገዛል፤ በላይ ይሸጣል' },
  { name: 'Jebena Block', nameAm: 'ጀበና', role: 'Works very large orders in small slices', roleAm: 'ትልልቅ ትዕዛዞችን በትንንሹ ይፈጽማል' },
] as const;

export const RETAIL = 0;
export const MAKER = 1;
export const MOMENTUM = 2;
export const VALUE = 3;
export const BLOCK = 4;
