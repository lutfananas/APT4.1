'use client'

/**
 * Komponen panduan pengisian: kartu rumus resmi (Lampiran 3c/4a/4b) dan
 * panel "Hasil hitung otomatis" dari isian tabel LKPT.
 */
import React from 'react'
import type { RumusDef } from '@/lib/accreditation'
import type { Metric } from '@/lib/lkpt-metrics'

export function RumusList({ rumus }: { rumus: RumusDef[] }) {
  if (!rumus.length) return null
  return (
    <div className="rumus">
      {rumus.map((r, i) => (
        <div key={i} className="rumus-card">
          <div className="rumus-head">
            <b>{r.nama}</b>
            {r.tabel && <span className="mono">{r.tabel}</span>}
          </div>
          <code className="rumus-f">{r.rumus}</code>
          {r.variabel.length > 0 && (
            <ul>
              {r.variabel.map((v, j) => (
                <li key={j}>{v}</li>
              ))}
            </ul>
          )}
          <div className="rumus-amb">
            Ambang Unggul: <b>{r.ambang}</b>
          </div>
        </div>
      ))}
    </div>
  )
}

const ST_LABEL: Record<Metric['status'], string> = { ok: 'Memenuhi', bad: 'Belum memenuhi', na: 'Data belum lengkap', info: 'Informasi' }

export function MetricList({ metrics, empty }: { metrics: Metric[]; empty?: string }) {
  if (!metrics.length) return empty ? <p className="metric-empty">{empty}</p> : null
  return (
    <div className="metrics" role="list">
      {metrics.map((m, i) => (
        <div key={i} className={`metric m-${m.status}`} role="listitem">
          <div className="metric-top">
            <span className="metric-label">{m.label}</span>
            <span className="metric-val">{m.value}</span>
          </div>
          <div className="metric-calc mono">
            {m.rumus} = {m.hitung}
          </div>
          <div className="metric-foot">
            <span className={`pill ${m.status === 'ok' ? 'ok' : m.status === 'bad' ? 'bad' : 'na'}`}>{ST_LABEL[m.status]}</span>
            <span>Ambang: {m.ambang}</span>
          </div>
          {m.note && <small className="metric-note">{m.note}</small>}
        </div>
      ))}
    </div>
  )
}
