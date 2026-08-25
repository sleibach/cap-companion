using CatalogService as service from '../../srv/cat-service';

annotate service.Books with @(
  UI.HeaderInfo: {
    TypeName      : 'Book',
    TypeNamePlural: 'Books',
    Title         : { Value: title },
    Description   : { Value: author }
  },

  UI.FieldGroup #General: {
    $Type: 'UI.FieldGroupType',
    Data : [
      { $Type: 'UI.DataField', Label: 'Title', Value: title },
      { $Type: 'UI.DataField', Label: 'Author', Value: author },
      { $Type: 'UI.DataField', Label: 'Genre', Value: genre },
      { $Type: 'UI.DataField', Label: 'Published year', Value: publishedYear }
    ]
  },

  UI.FieldGroup #Inventory: {
    $Type: 'UI.FieldGroupType',
    Data : [
      { $Type: 'UI.DataField', Label: 'Stock', Value: stock }
    ]
  },

  UI.FieldGroup #Details: {
    $Type: 'UI.FieldGroupType',
    Data : [
      { $Type: 'UI.DataField', Label: 'Description', Value: description }
    ]
  },

  UI.Facets: [
    {
      $Type : 'UI.ReferenceFacet',
      ID    : 'GeneralInfo',
      Label : 'General Information',
      Target: '@UI.FieldGroup#General'
    },
    {
      $Type : 'UI.ReferenceFacet',
      ID    : 'Inventory',
      Label : 'Availability',
      Target: '@UI.FieldGroup#Inventory'
    },
    {
      $Type : 'UI.ReferenceFacet',
      ID    : 'Details',
      Label : 'Details',
      Target: '@UI.FieldGroup#Details'
    }
  ],

  UI.LineItem: [
    { $Type: 'UI.DataField', Label: 'Title', Value: title },
    { $Type: 'UI.DataField', Label: 'Author', Value: author },
    { $Type: 'UI.DataField', Label: 'Genre', Value: genre },
    { $Type: 'UI.DataField', Label: 'Stock', Value: stock }
  ],

  UI.SelectionFields: [title, author],

  UI.Identification: [
    { $Type: 'UI.DataField', Value: title }
  ]
);
