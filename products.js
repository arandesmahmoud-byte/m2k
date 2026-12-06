/*
  M2K product data.
  كل منتج بيتضاف هنا، وبعدين بنعمل زرار "أضف للسلة" في الكارت بتاعه في index.html
  بـ data-add="<id>" وخانة مقاسات data-sizes-for="<id>".
  price: null لو السعر لسه مش معروف (وقتها الإجمالي بيتحدد على واتساب).
*/
window.M2K_PRODUCTS = {
  jeans: {
    id: 'jeans',
    name: 'بنطالون جينس وايد ليج',
    price: 400,
    oldPrice: 800,
    colours: ['فستقي', 'دنيم أزرق'],
    sizes: ['31', '32', '33', '34', '35', '36'],
    style: 'وايد ليج',
    image: 'jeans-pistachio-2.jpg'
  }
};
