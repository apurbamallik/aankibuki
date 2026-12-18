import { disconnectDatabases } from '../config/db.js';
import { dataStore } from '../repositories/dataStore.js';
import { wordDiscoveryService } from './wordDiscoveryService.js';

async function main(): Promise<void> {
  await dataStore.init();
  const log = await wordDiscoveryService.runDiscovery('manual');
  await dataStore.persistNow();
  console.log('=== AANKIBUKI WORD DISCOVERY CLI REPORT ===');
  console.log(JSON.stringify(log, null, 2));
  await disconnectDatabases();
}

void main();
