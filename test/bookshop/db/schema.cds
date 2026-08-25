namespace my.bookshop;

entity Books {
  key ID        : Integer;
  title         : String(111);
  author        : String(111);
  genre         : String(50);
  publishedYear : Integer;
  description   : String(500);
  stock         : Integer;
}
