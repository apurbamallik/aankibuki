import cron, { type ScheduledTask } from 'node-cron';
import { env } from '../config/env.js';
import { dataStore } from '../repositories/dataStore.js';
import { wordDiscoveryService } from '../word-discovery/wordDiscoveryService.js';

export interface SchedulerStatus {
  enabled: boolean;
  dailyDiscoveryCron: string;
  continuousIntervalMinutes: number;
  weeklyMaintenanceCron: string;
  lastDiscoveryRunAt: string | null;
  lastMaintenanceRunAt: string | null;
  lastMaintenanceRemovedDuplicates: number;
}

class WordScheduler {
  private tasks: ScheduledTask[] = [];
  private intervalTimer: NodeJS.Timeout | null = null;
  private startupTimer: NodeJS.Timeout | null = null;
  private lastDiscoveryRunAt: string | null = null;
  private lastMaintenanceRunAt: string | null = null;
  private lastMaintenanceRemovedDuplicates = 0;

  private readonly dailyCron = '*/30 * * * *';
  private readonly weeklyCron = '0 4 * * 0';

  start(): void {
    this.stop();
    if (!env.enableWordScheduler) {
      return;
    }

    // Immediate non-blocking startup sweep so fresh trending internet words load right away
    this.startupTimer = setTimeout(() => {
      this.startupTimer = null;
      if (!wordDiscoveryService.isRunning()) {
        void this.triggerDiscoveryNow('startup').catch(() => undefined);
      }
    }, 3_500);
    this.startupTimer.unref();

    // Continuous background interval search based on configured interval minutes
    this.scheduleContinuousInterval();

    // Weekly database health check & deduplication
    const weeklyTask = cron.schedule(this.weeklyCron, () => {
      this.runWeeklyHealthCheck();
    });

    this.tasks.push(weeklyTask);
  }

  scheduleContinuousInterval(): void {
    if (this.intervalTimer) {
      clearInterval(this.intervalTimer);
      this.intervalTimer = null;
    }
    if (!env.enableWordScheduler) return;

    const mins = Math.max(5, dataStore.getEngineConfig().discoveryIntervalMinutes || 30);
    this.intervalTimer = setInterval(() => {
      if (!wordDiscoveryService.isRunning()) {
        void this.triggerDiscoveryNow('scheduled').catch(() => undefined);
      }
    }, mins * 60_000);
    this.intervalTimer.unref();
  }

  stop(): void {
    if (this.startupTimer) {
      clearTimeout(this.startupTimer);
      this.startupTimer = null;
    }
    if (this.intervalTimer) {
      clearInterval(this.intervalTimer);
      this.intervalTimer = null;
    }
    for (const t of this.tasks) {
      t.stop();
    }
    this.tasks = [];
  }

  async triggerDiscoveryNow(trigger: 'manual' | 'scheduled' | 'startup' = 'manual') {
    const log = await wordDiscoveryService.runDiscovery(trigger);
    this.lastDiscoveryRunAt = log.finishedAt;
    return log;
  }

  runWeeklyHealthCheck(): {
    removedDuplicates: number;
    summary: ReturnType<typeof dataStore.getWordStatsSummary>;
  } {
    const { removedCount } = dataStore.deduplicateWords();
    this.lastMaintenanceRemovedDuplicates = removedCount;
    this.lastMaintenanceRunAt = new Date().toISOString();
    return {
      removedDuplicates: removedCount,
      summary: dataStore.getWordStatsSummary(),
    };
  }

  getStatus(): SchedulerStatus {
    const mins = Math.max(5, dataStore.getEngineConfig().discoveryIntervalMinutes || 30);
    return {
      enabled: env.enableWordScheduler,
      dailyDiscoveryCron: `Every ${mins} min (continuous)`,
      continuousIntervalMinutes: mins,
      weeklyMaintenanceCron: this.weeklyCron,
      lastDiscoveryRunAt: this.lastDiscoveryRunAt,
      lastMaintenanceRunAt: this.lastMaintenanceRunAt,
      lastMaintenanceRemovedDuplicates: this.lastMaintenanceRemovedDuplicates,
    };
  }
}

export const wordScheduler = new WordScheduler();
