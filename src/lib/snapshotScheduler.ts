import type { DailyPortfolioSnapshot } from '../types';

const API_BASE = '/api';

export interface SnapshotData {
  snapshot_date: string;
  total_value_twd: number;
  cash_twd: number;
  stock_value_twd: number;
  benchmark_value?: number;
  benchmark_return?: number;
}

/**
 * Create a daily portfolio snapshot
 */
export async function createSnapshot(data: SnapshotData): Promise<DailyPortfolioSnapshot> {
  const response = await fetch(`${API_BASE}/snapshots`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  
  if (!response.ok) {
    throw new Error('Failed to create snapshot');
  }
  
  return response.json();
}

/**
 * Get portfolio snapshot data for the scheduler
 */
export async function getPortfolioDataForSnapshot(): Promise<SnapshotData> {
  const [summaryResponse] = await Promise.all([
    fetch('/api/portfolio/summary').then(r => r.json())
  ]);
  
  // Get benchmark data if configured
  let benchmarkData = null;
  try {
    const settingsResponse = await fetch('/api/user-settings').then(r => r.json());
    if (settingsResponse?.benchmark_symbol) {
      const benchmarkResponse = await fetch(
        `/api/stock/${settingsResponse.benchmark_symbol}/quote`
      ).catch(() => null);
      if (benchmarkResponse?.ok) {
        benchmarkData = await benchmarkResponse.json();
      }
    }
  } catch (e) {
    // Benchmark not available, continue without it
  }
  
  const snapshotDate = new Date().toISOString().split('T')[0];
  
  return {
    snapshot_date: snapshotDate,
    total_value_twd: summaryResponse.total_value_twd || 0,
    cash_twd: summaryResponse.cash_twd || 0,
    stock_value_twd: summaryResponse.stock_value_twd || 0,
    benchmark_value: benchmarkData?.price,
    benchmark_return: benchmarkData?.change
  };
}

/**
 * Take a manual snapshot
 */
export async function takeManualSnapshot(): Promise<DailyPortfolioSnapshot> {
  const data = await getPortfolioDataForSnapshot();
  return createSnapshot(data);
}

/**
 * Check if today's snapshot already exists
 */
export async function hasTodaySnapshot(): Promise<boolean> {
  const today = new Date().toISOString().split('T')[0];
  const snapshots = await fetch(`/api/snapshots?days=1`).then(r => r.json());
  return snapshots.some((s: any) => s.snapshot_date === today);
}

/**
 * Get all snapshots within date range
 */
export async function getSnapshotsByDateRange(
  startDate: string,
  endDate: string
): Promise<DailyPortfolioSnapshot[]> {
  const days = Math.ceil(
    (new Date(endDate).getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24)
  );
  const snapshots = await fetch(`/api/snapshots?days=${days}`).then(r => r.json());
  return snapshots.filter((s: any) => 
    s.snapshot_date >= startDate && s.snapshot_date <= endDate
  );
}

/**
 * Portfolio Snapshot Scheduler
 * Automatically creates daily snapshots at market close (or midnight)
 */
export class SnapshotScheduler {
  private static instance: SnapshotScheduler;
  private timer: ReturnType<typeof setInterval> | null = null;
  private isRunning = false;
  
  private constructor() {}
  
  static getInstance(): SnapshotScheduler {
    if (!SnapshotScheduler.instance) {
      SnapshotScheduler.instance = new SnapshotScheduler();
    }
    return SnapshotScheduler.instance;
  }
  
  /**
   * Start the scheduler
   * Checks every hour if a daily snapshot should be created
   */
  start(): void {
    if (this.isRunning) return;
    
    this.isRunning = true;
    console.log('[SnapshotScheduler] Starting daily snapshot scheduler');
    
    // Check immediately on start
    this.checkAndCreateSnapshot();
    
    // Then check every hour
    this.timer = setInterval(() => {
      this.checkAndCreateSnapshot();
    }, 60 * 60 * 1000); // 1 hour
  }
  
  /**
   * Stop the scheduler
   */
  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.isRunning = false;
    console.log('[SnapshotScheduler] Stopped daily snapshot scheduler');
  }
  
  /**
   * Check if today's snapshot exists, create if not
   */
  private async checkAndCreateSnapshot(): Promise<void> {
    try {
      const hasSnapshot = await hasTodaySnapshot();
      
      if (!hasSnapshot) {
        console.log('[SnapshotScheduler] Creating daily snapshot for today');
        await takeManualSnapshot();
        console.log('[SnapshotScheduler] Daily snapshot created successfully');
      } else {
        console.log('[SnapshotScheduler] Today\'s snapshot already exists');
      }
    } catch (error) {
      console.error('[SnapshotScheduler] Failed to create snapshot:', error);
    }
  }
  
  /**
   * Check if scheduler is running
   */
  isActive(): boolean {
    return this.isRunning;
  }
}

/**
 * Initialize snapshot scheduler (call this when app starts)
 */
export function initSnapshotScheduler(): SnapshotScheduler {
  const scheduler = SnapshotScheduler.getInstance();
  scheduler.start();
  return scheduler;
}
