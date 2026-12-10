export const cosmetics = [
  {id:'red-shirt',label:'Красная форма',sprite:'red-shirt',clothes:'scarf',accessory:'badge',pet:'drone'},
  {id:'gray-helmet',label:'Шлем и броня',sprite:'gray-helmet',clothes:'armor',accessory:'antenna',pet:null},
  {id:'hard-hat',label:'Каска и жилет',sprite:'hard-hat',clothes:'vest',accessory:'wrench',pet:'bot'},
  {id:'gas-mask',label:'Костюм химзащиты',sprite:'gas-mask',clothes:'suit',accessory:'tank',pet:null},
  {id:'black-hat',label:'Шляпа и галстук',sprite:'black-hat',clothes:'tie',accessory:'monocle',pet:'ghost'},
  {id:'brown-hat',label:'Шляпа и рюкзак',sprite:'brown-hat',clothes:'coat',accessory:'backpack',pet:null},
  {id:'glasses',label:'Очки и шарф',sprite:'glasses',clothes:'scarf',accessory:'badge',pet:'cat'},
  {id:'gray-cap',label:'Кепка и комбинезон',sprite:'gray-cap',clothes:'overalls',accessory:'pocket',pet:null},
  {id:'spy',label:'Шпион',sprite:'spy',clothes:'cape',accessory:'tie',pet:'drone'},
  {id:'blue-shirt',label:'Синяя форма',sprite:'red-shirt',clothes:'blue',accessory:'badge',pet:'bot'},
];

export const cosmeticById = Object.fromEntries(cosmetics.map(item => [item.id,item]));
