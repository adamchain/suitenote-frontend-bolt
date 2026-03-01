import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Workbook } from '@fortune-sheet/react';
import '@fortune-sheet/react/dist/index.css';
import { useSpreadsheet, useUpdateSpreadsheet } from '../../services/spreadsheets.api';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Form';
import { PageSectionHeaderBar } from '../../components/page-sections';
import { toast } from '../../stores/notificationStore';
import {
  ArrowLeft,
  FloppyDisk,
  Clock,
  Users,
  CaretDown,
  Eye,
  Lock,
  Globe,
  Check,
  ChartBar,
  ChartLine,
  ChartPie,
  X,
} from '@phosphor-icons/react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import type { SpreadsheetVisibility } from '@standard/shared';

// ============ Data Conversion Utilities ============

// Convert FortuneSheet's 2D data array to celldata format for initialization
function convertDataToCelldata(data: unknown[][]): Array<{ r: number; c: number; v: unknown }> {
  const celldata: Array<{ r: number; c: number; v: unknown }> = [];
  if (!Array.isArray(data)) return celldata;

  for (let r = 0; r < data.length; r++) {
    const row = data[r];
    if (!Array.isArray(row)) continue;
    for (let c = 0; c < row.length; c++) {
      const cell = row[c];
      if (cell !== null && cell !== undefined) {
        celldata.push({ r, c, v: cell });
      }
    }
  }
  return celldata;
}

// Normalize sheet data - convert 'data' format back to 'celldata' format if needed
// Also clean up any malformed data from older saves
function normalizeSheetData(sheets: any[]): any[] {
  return sheets.map((sheet, index) => {
    let normalizedSheet = { ...sheet };

    // If sheet has 'data' (2D array) but no 'celldata', convert it
    if (sheet.data && Array.isArray(sheet.data) && !sheet.celldata) {
      const celldata = convertDataToCelldata(sheet.data);
      const { data: _, ...rest } = normalizedSheet;
      normalizedSheet = { ...rest, celldata };
    }

    // Ensure required fields exist with proper types
    normalizedSheet = {
      ...normalizedSheet,
      name: normalizedSheet.name || `Sheet${index + 1}`,
      index: normalizedSheet.index ?? String(index),
      order: normalizedSheet.order ?? index,
      status: normalizedSheet.status ?? 1,
      color: normalizedSheet.color || '',
      celldata: Array.isArray(normalizedSheet.celldata) ? normalizedSheet.celldata : [],
      config: normalizedSheet.config && typeof normalizedSheet.config === 'object'
        ? normalizedSheet.config
        : {},
    };

    // Clean up config object
    if (normalizedSheet.config) {
      normalizedSheet.config = {
        ...normalizedSheet.config,
        columnlen: normalizedSheet.config.columnlen && typeof normalizedSheet.config.columnlen === 'object'
          ? normalizedSheet.config.columnlen
          : {},
        rowlen: normalizedSheet.config.rowlen && typeof normalizedSheet.config.rowlen === 'object'
          ? normalizedSheet.config.rowlen
          : {},
      };

      // Remove any null/undefined values from columnlen and rowlen
      if (normalizedSheet.config.columnlen) {
        normalizedSheet.config.columnlen = Object.fromEntries(
          Object.entries(normalizedSheet.config.columnlen).filter(([_, v]) => v != null && typeof v === 'number')
        );
      }
      if (normalizedSheet.config.rowlen) {
        normalizedSheet.config.rowlen = Object.fromEntries(
          Object.entries(normalizedSheet.config.rowlen).filter(([_, v]) => v != null && typeof v === 'number')
        );
      }
    }

    // Clean up celldata - remove any malformed entries
    if (normalizedSheet.celldata && Array.isArray(normalizedSheet.celldata)) {
      normalizedSheet.celldata = normalizedSheet.celldata.filter((cell: any) => {
        return cell &&
               typeof cell === 'object' &&
               typeof cell.r === 'number' &&
               typeof cell.c === 'number' &&
               cell.r >= 0 &&
               cell.c >= 0;
      });
    }

    // Remove the 'data' field if it exists (FortuneSheet will recreate it)
    delete normalizedSheet.data;

    return normalizedSheet;
  });
}

// Create default sheet with proper configuration
function createDefaultSheet(): any {
  return {
    name: 'Sheet1',
    color: '',
    status: 1,
    order: 0,
    index: '0',
    celldata: [],
    config: {
      columnlen: {
        // Set reasonable default column widths (A-Z)
        0: 100, 1: 100, 2: 100, 3: 100, 4: 100,
        5: 100, 6: 100, 7: 100, 8: 100, 9: 100,
      },
      rowlen: {},
    },
    row: 50,
    column: 20,
    defaultRowHeight: 25,
    defaultColWidth: 100,
  };
}

// ============ Chart Utilities ============

type ChartType = 'bar' | 'line' | 'pie';

const CHART_COLORS = [
  '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
  '#ec4899', '#06b6d4', '#84cc16', '#f97316', '#6366f1',
];

function extractChartData(sheets: any[]): { labels: string[]; datasets: { name: string; values: number[] }[] } {
  if (!sheets.length) return { labels: [], datasets: [] };

  const sheet = sheets[0];
  const data2D = sheet.data;

  if (!data2D || !Array.isArray(data2D) || data2D.length < 2) {
    return { labels: [], datasets: [] };
  }

  const getCellValue = (cell: any): string | number | null => {
    if (cell === null || cell === undefined) return null;
    if (typeof cell === 'object') {
      return cell.v ?? cell.m ?? null;
    }
    return cell;
  };

  let maxRow = 0;
  let maxCol = 0;
  for (let r = 0; r < Math.min(data2D.length, 100); r++) {
    if (!data2D[r]) continue;
    for (let c = 0; c < Math.min(data2D[r].length, 26); c++) {
      const val = getCellValue(data2D[r][c]);
      if (val !== null && val !== '') {
        maxRow = Math.max(maxRow, r);
        maxCol = Math.max(maxCol, c);
      }
    }
  }

  if (maxRow < 1 || maxCol < 1) {
    return { labels: [], datasets: [] };
  }

  const labels: string[] = [];
  for (let r = 1; r <= maxRow; r++) {
    const val = getCellValue(data2D[r]?.[0]);
    labels.push(String(val ?? `Row ${r}`));
  }

  const datasets: { name: string; values: number[] }[] = [];
  for (let c = 1; c <= maxCol; c++) {
    const headerVal = getCellValue(data2D[0]?.[c]);
    const name = String(headerVal ?? `Series ${c}`);
    const values: number[] = [];

    for (let r = 1; r <= maxRow; r++) {
      const val = getCellValue(data2D[r]?.[c]);
      const num = typeof val === 'number' ? val : parseFloat(String(val));
      values.push(isNaN(num) ? 0 : num);
    }

    datasets.push({ name, values });
  }

  return { labels, datasets };
}

// ============ Chart Panel Component ============

function ChartPanel({ sheets, onClose }: { sheets: any[]; onClose: () => void }) {
  const [chartType, setChartType] = useState<ChartType>('bar');
  const { labels, datasets } = extractChartData(sheets);

  const chartData = labels.map((label, idx) => {
    const point: Record<string, string | number> = { name: label };
    datasets.forEach((ds) => {
      point[ds.name] = ds.values[idx] ?? 0;
    });
    return point;
  });

  const pieData = labels.map((label, idx) => ({
    name: label,
    value: datasets[0]?.values[idx] ?? 0,
  }));

  const hasData = labels.length > 0 && datasets.length > 0;

  return (
    <div className="w-72 border-l border-border bg-card flex flex-col shrink-0">
      <div className="flex items-center justify-between px-3 py-2 border-b border-border">
        <h3 className="font-medium text-sm">Chart</h3>
        <button
          type="button"
          onClick={onClose}
          className="p-1 hover:bg-muted rounded transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="p-3 space-y-3 flex-1 overflow-auto">
        <div className="flex gap-1">
          {(['bar', 'line', 'pie'] as ChartType[]).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setChartType(type)}
              className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded text-xs transition-colors ${
                chartType === type
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted hover:bg-muted/80'
              }`}
            >
              {type === 'bar' && <ChartBar className="h-3.5 w-3.5" />}
              {type === 'line' && <ChartLine className="h-3.5 w-3.5" />}
              {type === 'pie' && <ChartPie className="h-3.5 w-3.5" />}
              {type.charAt(0).toUpperCase() + type.slice(1)}
            </button>
          ))}
        </div>

        <div className="bg-background rounded-lg p-3 min-h-[200px] flex items-center justify-center">
          {!hasData ? (
            <div className="text-center text-muted-foreground text-xs">
              <p>No data to display</p>
              <p className="mt-1 opacity-70">
                Headers in row 1<br />Labels in column A
              </p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              {chartType === 'bar' ? (
                <BarChart data={chartData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 9 }} />
                  <YAxis tick={{ fontSize: 9 }} width={30} />
                  <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '6px' }} />
                  {datasets.map((ds, idx) => (
                    <Bar key={ds.name} dataKey={ds.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </BarChart>
              ) : chartType === 'line' ? (
                <LineChart data={chartData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 9 }} />
                  <YAxis tick={{ fontSize: 9 }} width={30} />
                  <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '6px' }} />
                  {datasets.map((ds, idx) => (
                    <Line
                      key={ds.name}
                      type="monotone"
                      dataKey={ds.name}
                      stroke={CHART_COLORS[idx % CHART_COLORS.length]}
                      strokeWidth={2}
                      dot={{ r: 2 }}
                    />
                  ))}
                </LineChart>
              ) : (
                <PieChart margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    outerRadius={60}
                    dataKey="value"
                    label={({ name }) => name}
                    labelLine={false}
                  >
                    {pieData.map((_, idx) => (
                      <Cell key={`cell-${idx}`} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '6px' }} />
                </PieChart>
              )}
            </ResponsiveContainer>
          )}
        </div>

        {hasData && (
          <p className="text-xs text-muted-foreground">
            {labels.length} rows, {datasets.length} series
          </p>
        )}
      </div>
    </div>
  );
}

// ============ Visibility Selector Component ============

function VisibilitySelector({
  value,
  onChange,
}: {
  value: SpreadsheetVisibility;
  onChange: (v: SpreadsheetVisibility) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  const options: { value: SpreadsheetVisibility; label: string; icon: React.ReactNode }[] = [
    { value: 'internal', label: 'Internal', icon: <Lock className="h-4 w-4" /> },
    { value: 'portal_visible', label: 'Portal', icon: <Eye className="h-4 w-4" /> },
    { value: 'shared', label: 'Shared', icon: <Globe className="h-4 w-4" /> },
  ];

  const selected = options.find((o) => o.value === value) || options[0];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 px-2 py-1 text-xs text-muted-foreground hover:text-foreground bg-muted/50 hover:bg-muted rounded transition-colors"
      >
        {selected.icon}
        <span className="hidden sm:inline">{selected.label}</span>
        <CaretDown className="h-3 w-3" />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute top-full right-0 mt-1 bg-card border border-border rounded-lg shadow-lg z-50 min-w-[140px]">
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-muted transition-colors first:rounded-t-lg last:rounded-b-lg"
              >
                {option.icon}
                <span className="flex-1 text-left">{option.label}</span>
                {value === option.value && <Check className="h-4 w-4 text-primary" />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ============ Main Spreadsheet Editor Component ============

export default function SpreadsheetEditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: spreadsheet, isLoading } = useSpreadsheet(id!);
  const updateMutation = useUpdateSpreadsheet();

  const [name, setName] = useState('');
  const [visibility, setVisibility] = useState<SpreadsheetVisibility>('internal');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [initialData, setInitialData] = useState<any[]>([]);
  const [showChart, setShowChart] = useState(false);

  const workbookDataRef = useRef<any[]>([]);
  const lastSavedRef = useRef<Date | null>(null);
  const isInitialLoadRef = useRef(true);
  const initialDataRef = useRef<string>('');
  const lastActivityRef = useRef<number>(Date.now());
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const spreadsheetIdRef = useRef<string | null>(null);

  // FortuneSheet configuration options
  const workbookOptions = useMemo(() => ({
    showToolbar: true,
    showFormulaBar: true,
    showSheetTabs: true,
    showGridLines: true,
    enableAddRow: true,
    enableAddBackTop: false,
    userInfo: false,
    showStatisticBar: false,
    cellContextMenu: [],  // Simplified context menu
    sheetTabContextMenu: [],  // Simplified sheet tab menu
    row: 100,
    column: 26,
    defaultRowHeight: 24,
    defaultColWidth: 90,
  }), []);

  // Initialize state from spreadsheet data
  useEffect(() => {
    if (spreadsheet) {
      const isNewSpreadsheet = spreadsheetIdRef.current !== spreadsheet._id;

      if (isNewSpreadsheet) {
        spreadsheetIdRef.current = spreadsheet._id;
        setName(spreadsheet.name);
        setVisibility(spreadsheet.visibility);

        let data: any[];
        if (Array.isArray(spreadsheet.data) && spreadsheet.data.length > 0) {
          // Normalize and clean up potentially malformed data
          data = normalizeSheetData(spreadsheet.data as any[]);

          // Apply consistent configuration to all sheets
          data = data.map((sheet) => ({
            ...sheet,
            row: 100,
            column: 26,
            defaultRowHeight: 24,
            defaultColWidth: 90,
            // Don't spread old row/column settings that might be invalid
          }));

          // Ensure at least one sheet is active
          const hasActiveSheet = data.some((s) => s.status === 1);
          if (!hasActiveSheet && data.length > 0) {
            data[0].status = 1;
          }
        } else {
          data = [createDefaultSheet()];
        }

        workbookDataRef.current = data;
        setInitialData(data);
        initialDataRef.current = JSON.stringify(data);
        isInitialLoadRef.current = true;
        setHasUnsavedChanges(false);
      }
    }
  }, [spreadsheet]);

  // Handle workbook changes
  const handleWorkbookChange = useCallback((data: any[]) => {
    workbookDataRef.current = data;
    lastActivityRef.current = Date.now();

    if (isInitialLoadRef.current) {
      isInitialLoadRef.current = false;
      return;
    }

    const currentDataStr = JSON.stringify(data);
    if (currentDataStr !== initialDataRef.current) {
      setHasUnsavedChanges(true);
    }
  }, []);

  // Save spreadsheet
  const handleSave = useCallback(
    async (saveVersion = false) => {
      if (!id || isSaving) return;

      setIsSaving(true);
      try {
        await updateMutation.mutateAsync({
          id,
          name,
          visibility,
          data: workbookDataRef.current,
          saveVersion,
        });
        setHasUnsavedChanges(false);
        lastSavedRef.current = new Date();
        initialDataRef.current = JSON.stringify(workbookDataRef.current);
        toast.success(saveVersion ? 'Version saved' : 'Saved');
      } catch {
        toast.error('Failed to save');
      } finally {
        setIsSaving(false);
      }
    },
    [id, name, visibility, updateMutation, isSaving]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSave(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSave]);

  // Auto-save after inactivity
  useEffect(() => {
    if (!hasUnsavedChanges || isSaving) {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
        autoSaveTimeoutRef.current = null;
      }
      return;
    }

    const checkAndSave = () => {
      const timeSinceLastActivity = Date.now() - lastActivityRef.current;
      const INACTIVITY_THRESHOLD = 5000;

      if (timeSinceLastActivity >= INACTIVITY_THRESHOLD) {
        handleSave(false);
      } else {
        const remainingTime = INACTIVITY_THRESHOLD - timeSinceLastActivity + 100;
        autoSaveTimeoutRef.current = setTimeout(checkAndSave, remainingTime);
      }
    };

    autoSaveTimeoutRef.current = setTimeout(checkAndSave, 5000);

    return () => {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
        autoSaveTimeoutRef.current = null;
      }
    };
  }, [hasUnsavedChanges, isSaving, handleSave]);

  // Warn before leaving
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  // Handle back navigation
  const handleBack = useCallback(() => {
    if (hasUnsavedChanges) {
      if (window.confirm('You have unsaved changes. Leave anyway?')) {
        navigate('/files');
      }
    } else {
      navigate('/files');
    }
  }, [hasUnsavedChanges, navigate]);

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!spreadsheet) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <p className="text-muted-foreground mb-4">Spreadsheet not found</p>
          <Button onClick={() => navigate('/files')}>Back to Files</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-background overflow-hidden">
      {/* Compact Header — shared toolbar bar style */}
      <PageSectionHeaderBar>
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={handleBack}
            className="p-1.5 hover:bg-muted rounded transition-colors shrink-0"
          >
            <ArrowLeft className="h-4 w-4 text-muted-foreground" />
          </button>

          <Input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setHasUnsavedChanges(true);
            }}
            className="w-48 sm:w-64 h-8 text-sm font-medium bg-transparent border-transparent hover:border-border focus:border-primary"
            placeholder="Spreadsheet name"
          />
        </div>

        <div className="flex items-center gap-2">
          <VisibilitySelector
            value={visibility}
            onChange={(v) => {
              setVisibility(v);
              setHasUnsavedChanges(true);
            }}
          />

          <div className="hidden sm:flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" />
            <span>v{spreadsheet.currentVersion}</span>
          </div>

          {spreadsheet.sharedWith.length > 0 && (
            <div className="hidden sm:flex items-center gap-1 text-xs text-muted-foreground">
              <Users className="h-3 w-3" />
              <span>{spreadsheet.sharedWith.length}</span>
            </div>
          )}

          {hasUnsavedChanges && (
            <span className="text-xs text-amber-500 hidden sm:inline">Unsaved</span>
          )}

          <Button
            variant={showChart ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setShowChart(!showChart)}
            className="h-7 px-2"
          >
            <ChartBar className="h-3.5 w-3.5" />
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleSave(true)}
            disabled={isSaving}
            className="h-7 px-2 hidden sm:flex"
          >
            Version
          </Button>

          <Button
            size="sm"
            onClick={() => handleSave(false)}
            disabled={isSaving}
            className="h-7 px-2"
          >
            <FloppyDisk className="h-3.5 w-3.5 sm:mr-1" />
            <span className="hidden sm:inline">{isSaving ? 'Saving...' : 'Save'}</span>
          </Button>
        </div>
      </PageSectionHeaderBar>

      {/* Main Content */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Spreadsheet Container */}
        <div className="flex-1 min-h-0 min-w-0 spreadsheet-container">
          {initialData.length > 0 && (
            <Workbook
              key={spreadsheet._id}
              data={initialData}
              onChange={handleWorkbookChange}
              lang="en"
              {...workbookOptions}
            />
          )}
        </div>

        {/* Chart Panel */}
        {showChart && (
          <ChartPanel
            sheets={workbookDataRef.current}
            onClose={() => setShowChart(false)}
          />
        )}
      </div>

      {/* Custom styles for FortuneSheet */}
      <style>{`
        .spreadsheet-container {
          position: relative;
          width: 100%;
          height: 100%;
        }

        .spreadsheet-container > div {
          width: 100% !important;
          height: 100% !important;
        }

        /* FortuneSheet overrides */
        .fortune-sheet-container {
          font-family: inherit !important;
        }

        .fortune-sheet-toolbar {
          border-bottom: 1px solid hsl(var(--border)) !important;
          background: hsl(var(--card)) !important;
          padding: 4px 8px !important;
          min-height: auto !important;
        }

        .fortune-sheet-toolbar-menu-button {
          height: 28px !important;
          min-width: 28px !important;
          font-size: 12px !important;
        }

        .fortune-sheet-formula-bar {
          border-bottom: 1px solid hsl(var(--border)) !important;
          background: hsl(var(--card)) !important;
          height: 28px !important;
        }

        .fortune-sheet-formula-bar input {
          font-size: 12px !important;
        }

        .fortune-sheet-sheet-tab {
          background: hsl(var(--muted)) !important;
          border-color: hsl(var(--border)) !important;
          font-size: 12px !important;
          height: 28px !important;
          line-height: 28px !important;
        }

        .fortune-sheet-sheet-tab.fortune-sheet-sheet-active {
          background: hsl(var(--card)) !important;
        }

        .fortune-sheet-sheet-area {
          border-top: 1px solid hsl(var(--border)) !important;
          background: hsl(var(--muted)) !important;
          height: 32px !important;
        }

        /* Cell styling */
        .fortune-sheet-cell-area table {
          font-size: 13px !important;
        }

        .fortune-sheet-cell-area td {
          border-color: hsl(var(--border)) !important;
        }

        /* Row and column headers */
        .fortune-sheet-rows-h, .fortune-sheet-cols-h-c {
          background: hsl(var(--muted)) !important;
          color: hsl(var(--muted-foreground)) !important;
          font-size: 11px !important;
        }

        /* Scrollbars */
        .fortune-sheet-scrollbar {
          background: hsl(var(--muted)) !important;
        }

        .fortune-sheet-scrollbar-move {
          background: hsl(var(--border)) !important;
          border-radius: 4px !important;
        }

        /* Input box when editing */
        #fortune-sheet-input-box {
          font-size: 13px !important;
          font-family: inherit !important;
        }

        /* Selection highlight */
        .fortune-sheet-selection-copy {
          border-color: hsl(var(--primary)) !important;
        }

        /* Context menu */
        .fortune-context-menu {
          background: hsl(var(--card)) !important;
          border: 1px solid hsl(var(--border)) !important;
          border-radius: 8px !important;
          box-shadow: 0 4px 12px rgba(0,0,0,0.1) !important;
        }

        .fortune-context-menu .fortune-context-menu-item {
          font-size: 13px !important;
          padding: 6px 12px !important;
        }

        .fortune-context-menu .fortune-context-menu-item:hover {
          background: hsl(var(--muted)) !important;
        }
      `}</style>
    </div>
  );
}
