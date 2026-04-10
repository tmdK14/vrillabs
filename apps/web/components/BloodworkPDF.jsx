import {
  Document, Page, Text, View, StyleSheet, Font
} from '@react-pdf/renderer';

const STATUS_LABEL = {
  low:      'LOW',
  normal:   'NORMAL',
  high:     'HIGH',
  critical: 'CRITICAL',
};

const STATUS_COLOR = {
  low:      '#60a5fa',
  normal:   '#4ade80',
  high:     '#facc15',
  critical: '#f87171',
};

const CATEGORY_ORDER = [
  'hormones', 'lipids', 'metabolic', 'cbc',
  'inflammation', 'liver', 'kidney', 'other',
];

const PRIORITY_COLOR = {
  high:   '#ffffff',
  medium: 'rgba(255,255,255,0.7)',
  low:    'rgba(255,255,255,0.45)',
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  page: {
    backgroundColor: '#0a0a0f',
    color: '#ffffff',
    fontFamily: 'Helvetica',
    paddingTop: 48,
    paddingBottom: 48,
    paddingHorizontal: 48,
  },

  // Header
  header: { marginBottom: 32, borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: 20 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  brand: { fontSize: 22, fontFamily: 'Helvetica-Bold', letterSpacing: 4, color: '#ffffff' },
  headerMeta: { alignItems: 'flex-end' },
  headerMetaLabel: { fontSize: 7, letterSpacing: 2, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', marginBottom: 3 },
  headerMetaValue: { fontSize: 9, color: 'rgba(255,255,255,0.5)', fontFamily: 'Courier' },

  // Title
  reportTitle: { marginTop: 14 },
  reportTitleLabel: { fontSize: 7, letterSpacing: 3, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', marginBottom: 6 },
  reportTitleText: { fontSize: 20, fontFamily: 'Helvetica-Bold', color: '#ffffff', letterSpacing: 1 },

  // Score row
  scoreRow: { flexDirection: 'row', gap: 16, marginBottom: 28, marginTop: 4 },
  scoreBox: { flex: 1, border: '1px solid rgba(255,255,255,0.12)', padding: 14, backgroundColor: 'rgba(255,255,255,0.02)' },
  scoreLabel: { fontSize: 7, letterSpacing: 2, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', marginBottom: 6 },
  scoreValue: { fontSize: 26, fontFamily: 'Helvetica-Bold', color: '#ffffff' },
  scoreUnit: { fontSize: 9, color: 'rgba(255,255,255,0.4)', marginTop: 2 },

  // Section header
  sectionLabel: { fontSize: 7, letterSpacing: 3, color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', marginBottom: 10, marginTop: 20 },

  // Category
  categoryLabel: { fontSize: 7, letterSpacing: 2, color: 'rgba(255,255,255,0.25)', textTransform: 'uppercase', marginBottom: 6, marginTop: 14 },

  // Biomarker table
  tableHeader: { flexDirection: 'row', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: 5, marginBottom: 4 },
  tableHeaderCell: { fontSize: 7, letterSpacing: 1, color: 'rgba(255,255,255,0.25)', textTransform: 'uppercase' },
  tableRow: { flexDirection: 'row', paddingVertical: 6, borderBottom: '1px solid rgba(255,255,255,0.04)' },
  colName:   { flex: 3 },
  colValue:  { flex: 2 },
  colRange:  { flex: 3 },
  colStatus: { flex: 1.5, alignItems: 'flex-end' },
  cellText:  { fontSize: 9, color: 'rgba(255,255,255,0.7)' },
  statusBadge: { fontSize: 7, letterSpacing: 1, fontFamily: 'Helvetica-Bold' },

  // Insights
  insightRow: { flexDirection: 'row', gap: 10, paddingVertical: 8, borderBottom: '1px solid rgba(255,255,255,0.05)' },
  insightNum: { fontSize: 8, fontFamily: 'Courier', color: 'rgba(255,255,255,0.2)', width: 20, paddingTop: 1 },
  insightText: { flex: 1, fontSize: 9, color: 'rgba(255,255,255,0.6)', lineHeight: 1.6 },

  // Peptide stack
  peptideCard: { border: '1px solid rgba(255,255,255,0.12)', padding: 12, marginBottom: 8, backgroundColor: 'rgba(255,255,255,0.02)' },
  peptideCompound: { fontSize: 12, fontFamily: 'Helvetica-Bold', color: '#ffffff', marginBottom: 5, letterSpacing: 0.5 },
  peptideRationale: { fontSize: 8, color: 'rgba(255,255,255,0.5)', lineHeight: 1.5, marginBottom: 5 },
  peptideDosing: { fontSize: 8, fontFamily: 'Courier', color: 'rgba(255,255,255,0.35)' },

  // Footer
  footer: { marginTop: 32, paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.08)' },
  footerText: { fontSize: 7, color: 'rgba(255,255,255,0.2)', lineHeight: 1.6 },
  pageNum: { position: 'absolute', bottom: 24, right: 48, fontSize: 8, color: 'rgba(255,255,255,0.2)', fontFamily: 'Courier' },

  // Divider
  divider: { borderBottom: '1px solid rgba(255,255,255,0.08)', marginVertical: 12 },
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate() {
  return new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

// ─── Document ────────────────────────────────────────────────────────────────

export function BloodworkPDF({ data, username }) {
  const {
    biomarkers = [],
    insights   = [],
    peptide_stack,
    overall_score,
    biological_age,
  } = data;

  const grouped = CATEGORY_ORDER.reduce((acc, cat) => {
    const items = biomarkers.filter(b => b.category === cat);
    if (items.length > 0) acc[cat] = items;
    return acc;
  }, {});

  return (
    <Document
      title="VRIL Labs — Bloodwork Analysis"
      author="VRIL Labs"
      subject="Bloodwork Analysis Report"
    >
      <Page size="A4" style={s.page}>

        {/* ── Header ──────────────────────────────────────────────── */}
        <View style={s.header}>
          <View style={s.headerTop}>
            <Text style={s.brand}>VRIL</Text>
            <View style={s.headerMeta}>
              <Text style={s.headerMetaLabel}>Report Date</Text>
              <Text style={s.headerMetaValue}>{formatDate()}</Text>
              {username && (
                <>
                  <Text style={[s.headerMetaLabel, { marginTop: 6 }]}>Subject</Text>
                  <Text style={s.headerMetaValue}>{username}</Text>
                </>
              )}
            </View>
          </View>
          <View style={s.reportTitle}>
            <Text style={s.reportTitleLabel}>Bloodwork Analysis</Text>
            <Text style={s.reportTitleText}>Your Lab Results</Text>
          </View>
        </View>

        {/* ── Score row ────────────────────────────────────────────── */}
        {(overall_score != null || biological_age != null) && (
          <View style={s.scoreRow}>
            {overall_score != null && (
              <View style={s.scoreBox}>
                <Text style={s.scoreLabel}>Health Score</Text>
                <Text style={s.scoreValue}>{overall_score}<Text style={s.scoreUnit}> / 100</Text></Text>
              </View>
            )}
            {biological_age != null && (
              <View style={s.scoreBox}>
                <Text style={s.scoreLabel}>Biological Age</Text>
                <Text style={s.scoreValue}>{biological_age}<Text style={s.scoreUnit}> yrs</Text></Text>
              </View>
            )}
            <View style={[s.scoreBox, { flex: 2 }]}>
              <Text style={s.scoreLabel}>Biomarkers Tested</Text>
              <Text style={s.scoreValue}>{biomarkers.length}</Text>
            </View>
          </View>
        )}

        {/* ── Biomarkers ───────────────────────────────────────────── */}
        {Object.keys(grouped).length > 0 && (
          <>
            <Text style={s.sectionLabel}>Biomarker Results</Text>

            {/* Table header */}
            <View style={s.tableHeader}>
              <View style={s.colName}><Text style={s.tableHeaderCell}>Marker</Text></View>
              <View style={s.colValue}><Text style={s.tableHeaderCell}>Value</Text></View>
              <View style={s.colRange}><Text style={s.tableHeaderCell}>Reference Range</Text></View>
              <View style={s.colStatus}><Text style={[s.tableHeaderCell, { textAlign: 'right' }]}>Status</Text></View>
            </View>

            {Object.entries(grouped).map(([cat, markers]) => (
              <View key={cat}>
                <Text style={s.categoryLabel}>{cat.toUpperCase()}</Text>
                {markers.map((m, i) => (
                  <View key={i} style={s.tableRow} wrap={false}>
                    <View style={s.colName}>
                      <Text style={s.cellText}>{m.name}</Text>
                    </View>
                    <View style={s.colValue}>
                      <Text style={s.cellText}>{m.value} {m.unit}</Text>
                    </View>
                    <View style={s.colRange}>
                      <Text style={[s.cellText, { color: 'rgba(255,255,255,0.35)' }]}>
                        {m.reference_min != null && m.reference_max != null
                          ? `${m.reference_min} – ${m.reference_max} ${m.unit}`
                          : '—'}
                      </Text>
                    </View>
                    <View style={s.colStatus}>
                      <Text style={[s.statusBadge, { color: STATUS_COLOR[m.status] || '#ffffff', textAlign: 'right' }]}>
                        {STATUS_LABEL[m.status] || m.status?.toUpperCase() || '—'}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </>
        )}

        {/* ── Insights ─────────────────────────────────────────────── */}
        {insights.length > 0 && (
          <>
            <Text style={s.sectionLabel}>Health Insights</Text>
            {insights.map((insight, i) => (
              <View key={i} style={s.insightRow} wrap={false}>
                <Text style={s.insightNum}>{String(i + 1).padStart(2, '0')}</Text>
                <Text style={s.insightText}>{insight}</Text>
              </View>
            ))}
          </>
        )}

        {/* ── Peptide Stack ─────────────────────────────────────────── */}
        {peptide_stack?.stack?.length > 0 && (
          <>
            <Text style={s.sectionLabel}>Personalized Peptide Stack</Text>
            {peptide_stack.summary && (
              <Text style={[s.insightText, { marginBottom: 10 }]}>{peptide_stack.summary}</Text>
            )}
            {peptide_stack.stack.map((item, i) => (
              <View key={i} style={s.peptideCard} wrap={false}>
                <Text style={[s.peptideCompound, { color: PRIORITY_COLOR[item.priority] || '#ffffff' }]}>
                  {item.compound}
                </Text>
                <Text style={s.peptideRationale}>{item.rationale}</Text>
                <Text style={s.peptideDosing}>{item.dosing}</Text>
              </View>
            ))}
          </>
        )}

        {/* ── Footer / Disclaimer ──────────────────────────────────── */}
        <View style={s.footer}>
          <Text style={s.footerText}>
            This report is generated by AI for informational and research purposes only. It does not constitute
            medical advice. Consult a licensed physician before making any health or supplementation decisions.
            VRIL Labs — vrillabs.com
          </Text>
        </View>

        {/* Page number */}
        <Text style={s.pageNum} render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} fixed />

      </Page>
    </Document>
  );
}
