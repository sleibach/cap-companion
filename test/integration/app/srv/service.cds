using { integration as db } from '../db/schema';

service IntegrationService {
  entity Placeholder as projection on db.Placeholder;
}
