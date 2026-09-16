import { useState, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import * as XLSX from 'xlsx'
import { supabase } from '../../lib/supabase'
import toast from 'react-hot-toast'
import {
  X, Upload, FileSpreadsheet, Download, CheckCircle,
  AlertCircle, Loader, ChevronDown, ChevronUp, Info, TriangleAlert
} from 'lucide-react'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const TEMPLATE_HEADERS = [
  'product_code', 'name', 'category', 'unit',
  'quantity', 'unit_price', 'reorder_threshold',
  'preferred_supplier', 'description'
]

const SAMPLE_ROWS = [
  ['CTN-001', 'Premium Cotton Thread', 'Cotton', 'kg', 100, 250.00, 20, 'ABC Textiles', 'High quality cotton thread'],
  ['CLT-002', 'Denim Fabric Roll', 'Cloth', 'meters', 500, 85.50, 50, 'XYZ Fabrics', 'Premium denim fabric'],
  ['ACC-003', 'Metal Zipper Pack', 'Accessories', 'pcs', 200, 12.00, 30, '', ''],
]

const REQUIRED_COLS   = ['product_code', 'name', 'category']
const OPTIONAL_COLS   = ['unit', 'quantity', 'unit_price', 'reorder_threshold', 'preferred_supplier', 'description']

function downloadTemplate() {
  const wb  = XLSX.utils.book_new()
  const ws  = XLSX.utils.aoa_to_sheet([TEMPLATE_HEADERS, ...SAMPLE_ROWS])

  // Column widths
  ws['!cols'] = TEMPLATE_HEADERS.map((h) => ({ wch: Math.max(h.length + 4, 18) }))

  XLSX.utils.book_append_sheet(wb, ws, 'Inventory')
  XLSX.writeFile(wb, 'stockos_inventory_template.xlsx')
}

function parseExcel(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const wb      = XLSX.read(e.target.result, { type: 'array' })
        const ws      = wb.Sheets[wb.SheetNames[0]]
        const raw     = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' })
        if (!raw.length) { reject(new Error('Excel file is empty')); return }

        const headers  = raw[0].map((h) => String(h).trim().toLowerCase().replace(/ /g, '_'))
        const dataRows = raw.slice(1)

        // Validate required columns
        const missing = REQUIRED_COLS.filter((c) => !headers.includes(c))
        if (missing.length) {
          reject(new Error(`Missing required columns: ${missing.join(', ')}`))
          return
        }

        const rows = dataRows.map((row, i) => {
          const obj = {}
          headers.forEach((h, idx) => { obj[h] = row[idx] ?? '' })
          return { _row: i + 2, ...obj }
        }).filter((r) => {
          // filter out blank rows
          return TEMPLATE_HEADERS.some((h) => String(r[h] || '').trim() !== '')
        })

        resolve({ headers, rows })
      } catch (err) {
        reject(new Error('Could not parse Excel file: ' + err.message))
      }
    }
    reader.onerror = () => reject(new Error('Failed to read file'))
    reader.readAsArrayBuffer(file)
  })
}

/* ─── Sub-components ───────────────────────────────────────────────────────── */

function ColumnBadge({ label, required }) {
  return (
    <span
      className="text-xs px-2 py-0.5 rounded-md font-mono"
      style={required
        ? { background: 'rgba(126,255,212,0.1)', color: '#7effd4', border: '1px solid rgba(126,255,212,0.2)' }
        : { background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.4)', border: '1px solid rgba(255,255,255,0.08)' }
      }
    >
      {label}
    </span>
  )
}

function ResultPanel({ result }) {
  const [showErrors, setShowErrors] = useState(false)
  const hasErrors = result.errors?.length > 0

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      className="space-y-4">
      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Inserted', value: result.inserted, color: '#7effd4', bg: 'rgba(126,255,212,0.08)' },
          { label: 'Updated',  value: result.updated,  color: '#60a5fa', bg: 'rgba(96,165,250,0.08)' },
          { label: 'Errors',   value: result.errors?.length || 0, color: '#f87171', bg: 'rgba(248,113,113,0.08)' },
        ].map(({ label, value, color, bg }) => (
          <div key={label} className="rounded-xl p-4 text-center" style={{ background: bg, border: `1px solid ${color}22` }}>
            <div className="text-2xl font-bold font-mono" style={{ color }}>{value}</div>
            <div className="text-xs text-muted mt-1">{label}</div>
          </div>
        ))}
      </div>

      {/* Success message */}
      <div className="flex items-center gap-2 p-3 rounded-xl"
        style={{ background: 'rgba(126,255,212,0.06)', border: '1px solid rgba(126,255,212,0.15)' }}>
        <CheckCircle size={16} style={{ color: '#7effd4' }} />
        <span className="text-sm" style={{ color: '#7effd4' }}>
          Import complete — {result.inserted + result.updated} product{result.inserted + result.updated !== 1 ? 's' : ''} processed.
        </span>
      </div>

      {/* Error list */}
      {hasErrors && (
        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid rgba(248,113,113,0.2)' }}>
          <button
            onClick={() => setShowErrors((s) => !s)}
            className="w-full flex items-center justify-between px-4 py-2.5 text-sm text-left"
            style={{ background: 'rgba(248,113,113,0.06)', color: '#f87171' }}
          >
            <span className="flex items-center gap-2">
              <TriangleAlert size={14} />
              {result.errors.length} row{result.errors.length !== 1 ? 's' : ''} had errors
            </span>
            {showErrors ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          <AnimatePresence>
            {showErrors && (
              <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }}
                className="overflow-hidden">
                <div className="max-h-32 overflow-y-auto p-3 space-y-1.5">
                  {result.errors.map((e, i) => (
                    <div key={i} className="text-xs flex gap-2 text-muted">
                      <span className="font-mono text-red-400/70 shrink-0">Row {e.row}</span>
                      <span>{e.reason}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  )
}

/* ─── Main Modal ───────────────────────────────────────────────────────────── */

export default function ExcelImportModal({ onClose, onSuccess }) {
  const [dragging, setDragging]  = useState(false)
  const [file, setFile]         = useState(null)
  const [preview, setPreview]   = useState(null)   // { headers, rows }
  const [parseError, setParseError] = useState(null)
  const [uploading, setUploading]   = useState(false)
  const [result, setResult]     = useState(null)
  const [expandPreview, setExpandPreview] = useState(false)
  const fileRef = useRef()

  const processFile = useCallback(async (f) => {
    if (!f) return
    // Validate extension
    const name = f.name.toLowerCase()
    if (!name.endsWith('.xlsx') && !name.endsWith('.xls')) {
      setParseError('Please upload an Excel file (.xlsx or .xls)')
      setFile(null); setPreview(null)
      return
    }
    setFile(f)
    setParseError(null)
    setResult(null)
    try {
      const parsed = await parseExcel(f)
      setPreview(parsed)
    } catch (err) {
      setParseError(err.message)
      setPreview(null)
    }
  }, [])

  const onDrop = useCallback((e) => {
    e.preventDefault(); setDragging(false)
    processFile(e.dataTransfer.files[0])
  }, [processFile])

  async function handleUpload() {
    if (!file) return
    setUploading(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const token = session?.access_token
      if (!token) throw new Error('Not authenticated')

      const formData = new FormData()
      formData.append('file', file)

      const res = await fetch(`${API_BASE}/api/inventory/import-excel`, {
        method:  'POST',
        headers: { Authorization: `Bearer ${token}` },
        body:    formData,
      })

      const json = await res.json()
      if (!res.ok) {
        throw new Error(json.detail || 'Import failed')
      }

      setResult(json)
      if (json.inserted + json.updated > 0) {
        toast.success(`Import complete: ${json.inserted} inserted, ${json.updated} updated`)
        onSuccess?.()
      } else {
        toast('No products were imported. Check error details.', { icon: '⚠️' })
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setUploading(false)
    }
  }

  function reset() {
    setFile(null); setPreview(null); setParseError(null); setResult(null)
  }

  // Preview columns to show (cap at 6 for space)
  const previewCols = preview
    ? TEMPLATE_HEADERS.filter((h) => preview.headers.includes(h)).slice(0, 7)
    : []
  const previewRows = expandPreview ? preview?.rows : preview?.rows?.slice(0, 5)

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        <motion.div
          initial={{ scale: 0.94, y: 24, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.94, y: 12, opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl flex flex-col"
          style={{ background: '#12131f', border: '1px solid rgba(255,255,255,0.07)' }}
        >
          {/* ── Header ── */}
          <div className="flex items-center justify-between p-6 border-b border-border sticky top-0 z-10"
            style={{ background: '#12131f' }}>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ background: 'rgba(126,255,212,0.1)', border: '1px solid rgba(126,255,212,0.2)' }}>
                <FileSpreadsheet size={17} style={{ color: '#7effd4' }} />
              </div>
              <div>
                <h2 className="font-display font-bold text-white text-base">Import Excel</h2>
                <p className="text-muted text-xs">Bulk update inventory from .xlsx file</p>
              </div>
            </div>
            <motion.button whileHover={{ scale: 1.1, rotate: 90 }} onClick={onClose}
              className="text-muted hover:text-white transition-colors">
              <X size={18} />
            </motion.button>
          </div>

          <div className="p-6 space-y-5 flex-1">

            {/* ── Column reference ── */}
            <div className="rounded-xl p-4 space-y-2"
              style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
              <div className="flex items-center gap-1.5 text-xs text-muted mb-2">
                <Info size={12} /> Expected columns
              </div>
              <div className="flex flex-wrap gap-1.5">
                {REQUIRED_COLS.map((c) => <ColumnBadge key={c} label={c} required />)}
                {OPTIONAL_COLS.map((c) => <ColumnBadge key={c} label={c} required={false} />)}
              </div>
              <p className="text-xs text-muted mt-1.5">
                Existing products matched by <span style={{ color: '#7effd4' }} className="font-mono">product_code</span> will be <strong className="text-white">updated</strong>; new codes will be <strong className="text-white">inserted</strong>.
              </p>
            </div>

            {/* ── Drop zone ── */}
            {!result && (
              <div
                onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                onClick={() => !file && fileRef.current?.click()}
                className="rounded-2xl transition-all cursor-pointer select-none"
                style={{
                  border: `2px dashed ${dragging ? 'rgba(126,255,212,0.6)' : file ? 'rgba(126,255,212,0.3)' : 'rgba(255,255,255,0.1)'}`,
                  background: dragging ? 'rgba(126,255,212,0.04)' : 'rgba(255,255,255,0.02)',
                  padding: '28px 20px',
                  textAlign: 'center',
                }}
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept=".xlsx,.xls"
                  className="hidden"
                  onChange={(e) => processFile(e.target.files[0])}
                />
                <motion.div animate={dragging ? { scale: 1.05 } : { scale: 1 }} transition={{ type: 'spring', stiffness: 300 }}>
                  <Upload size={28} className="mx-auto mb-3"
                    style={{ color: file ? '#7effd4' : 'rgba(255,255,255,0.25)' }} />
                  {file ? (
                    <div>
                      <p className="font-medium text-white text-sm">{file.name}</p>
                      <p className="text-xs text-muted mt-0.5">{(file.size / 1024).toFixed(1)} KB ·
                        <button onClick={(e) => { e.stopPropagation(); reset() }}
                          className="ml-1 underline hover:text-white transition-colors">change file</button>
                      </p>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm text-white">Drop your Excel file here, or click to browse</p>
                      <p className="text-xs text-muted mt-1">Supports .xlsx and .xls files</p>
                    </>
                  )}
                </motion.div>
              </div>
            )}

            {/* ── Parse error ── */}
            <AnimatePresence>
              {parseError && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="rounded-xl px-4 py-3 flex items-start gap-2.5"
                  style={{ background: 'rgba(248,113,113,0.07)', border: '1px solid rgba(248,113,113,0.2)' }}>
                  <AlertCircle size={15} className="shrink-0 mt-0.5" style={{ color: '#f87171' }} />
                  <p className="text-sm" style={{ color: '#f87171' }}>{parseError}</p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* ── Preview table ── */}
            <AnimatePresence>
              {preview && !result && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs text-muted">
                      Preview — <span className="text-white font-medium">{preview.rows.length}</span> data rows detected
                    </p>
                    {preview.rows.length > 5 && (
                      <button
                        onClick={() => setExpandPreview((e) => !e)}
                        className="text-xs flex items-center gap-1 hover:text-white transition-colors"
                        style={{ color: 'rgba(126,255,212,0.7)' }}>
                        {expandPreview ? <><ChevronUp size={11} /> Show less</> : <><ChevronDown size={11} /> Show all {preview.rows.length}</>}
                      </button>
                    )}
                  </div>
                  <div className="rounded-xl overflow-hidden"
                    style={{ border: '1px solid rgba(255,255,255,0.07)' }}>
                    <div className="overflow-x-auto max-h-52">
                      <table className="w-full text-xs">
                        <thead>
                          <tr style={{ background: 'rgba(255,255,255,0.03)' }}>
                            {previewCols.map((h) => (
                              <th key={h} className="text-left px-3 py-2 font-medium whitespace-nowrap"
                                style={{ color: REQUIRED_COLS.includes(h) ? '#7effd4' : 'rgba(255,255,255,0.4)' }}>
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {previewRows.map((row, i) => (
                            <tr key={i} className="border-t"
                              style={{ borderColor: 'rgba(255,255,255,0.04)' }}>
                              {previewCols.map((h) => (
                                <td key={h} className="px-3 py-2 text-white/70 max-w-[140px] truncate whitespace-nowrap">
                                  {String(row[h] ?? '—')}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* ── Result panel ── */}
            {result && <ResultPanel result={result} />}
          </div>

          {/* ── Footer ── */}
          <div className="flex items-center gap-3 p-6 border-t border-border">
            {/* Download template */}
            <motion.button
              whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
              onClick={downloadTemplate}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm btn-ghost"
            >
              <Download size={14} /> Template
            </motion.button>

            <div className="flex-1" />

            {result ? (
              <>
                <motion.button whileTap={{ scale: 0.97 }} onClick={reset}
                  className="px-4 py-2.5 rounded-xl btn-ghost text-sm">
                  Import Another
                </motion.button>
                <motion.button whileTap={{ scale: 0.97 }} onClick={onClose}
                  className="btn-primary px-5 py-2.5 rounded-xl text-sm">
                  Done
                </motion.button>
              </>
            ) : (
              <>
                <motion.button whileTap={{ scale: 0.97 }} onClick={onClose}
                  className="px-4 py-2.5 rounded-xl btn-ghost text-sm">
                  Cancel
                </motion.button>
                <motion.button
                  whileHover={preview ? { scale: 1.02, boxShadow: '0 0 28px rgba(126,255,212,0.3)' } : {}}
                  whileTap={{ scale: 0.97 }}
                  onClick={handleUpload}
                  disabled={!preview || uploading}
                  className="btn-primary flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {uploading
                    ? <><motion.div animate={{ rotate: 360 }} transition={{ duration: 0.7, repeat: Infinity }}><Loader size={14} /></motion.div> Importing…</>
                    : <><Upload size={14} /> Confirm &amp; Import {preview ? `(${preview.rows.length} rows)` : ''}</>
                  }
                </motion.button>
              </>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
