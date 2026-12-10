// Tabelle di regole fisse (caselle incantesimo, multiclasse, livelli ASI, monete...), uscite da app.js.
export const AB_ID = {strength:'str', dexterity:'dex', constitution:'con', intelligence:'int', wisdom:'wis', charisma:'cha'};
export const MC_PROF = {Barbarian:'Shields, Martial weapons', Bard:'Light armor, one skill of your choice, one musical instrument', Cleric:'Light and Medium armor, Shields', Druid:'Light armor, Shields',
  Fighter:'Light and Medium armor, Shields, Martial weapons', Monk:'none', Paladin:'Light and Medium armor, Shields, Martial weapons', Ranger:'Light and Medium armor, Shields, Martial weapons, one skill from the Ranger list',
  Rogue:"Light armor, one skill from the Rogue list, Thieves' Tools", Sorcerer:'none', Warlock:'Light armor', Wizard:'none'};
export const THIRD = {3:[2],4:[3],5:[3],6:[3],7:[4,2],8:[4,2],9:[4,2],10:[4,3],11:[4,3],12:[4,3],13:[4,3,2],14:[4,3,2],15:[4,3,2],16:[4,3,3],17:[4,3,3],18:[4,3,3],19:[4,3,3,1],20:[4,3,3,1]};
export const FULL_SLOTS = [[2],[3],[4,2],[4,3],[4,3,2],[4,3,3],[4,3,3,1],[4,3,3,2],[4,3,3,3,1],[4,3,3,3,2],[4,3,3,3,2,1],[4,3,3,3,2,1],[4,3,3,3,2,1,1],[4,3,3,3,2,1,1],[4,3,3,3,2,1,1,1],[4,3,3,3,2,1,1,1],[4,3,3,3,2,1,1,1,1],[4,3,3,3,3,1,1,1,1],[4,3,3,3,3,2,1,1,1],[4,3,3,3,3,2,2,1,1]];
export const PREP_EXTRA = {Artificer:[2,2,3,4,4,6,6,7,7,9,9,10,10,11,11,12,12,14,14,15]};
export const FIXED_PREP = ['Bard', 'Sorcerer', 'Warlock'];
export const ASI_LEVELS = {Fighter:[4,6,8,12,14,16,19], Rogue:[4,8,10,12,16,19]};
export const ROMAN = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
export const RARITIES = ['', 'Common', 'Uncommon', 'Rare', 'Very Rare', 'Legendary', 'Artifact'];
export const INV_CATS = ['Weapons', 'Armor & Shields', 'Magic Items', 'Potions & Consumables', 'Adventuring Gear', 'Tools & Kits', 'Ammunition', 'Treasure & Valuables', 'Quest & Misc'];
export const SCHOOL = {A:'Abjuration',C:'Conjuration',D:'Divination',E:'Enchantment',V:'Evocation',I:'Illusion',N:'Necromancy',T:'Transmutation',P:'Psionic'};
