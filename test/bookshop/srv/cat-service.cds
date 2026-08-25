using { my.bookshop as my } from '../db/schema';

service CatalogService @(path: '/odata/v4/catalog') {
  @readonly entity Books as projection on my.Books;
}
