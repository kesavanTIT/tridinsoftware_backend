const express = require('express');
const router = express.Router();
const prisma = require('../config/prisma');
const fs = require('fs');
const path = require('path');

// Persistent JSON file fallback path (ensures bulletproof uptime)
const dataDir = path.join(__dirname, '../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}
const fallbackFile = path.join(dataDir, 'payslips.json');

const readFallbackPayslips = () => {
  try {
    if (fs.existsSync(fallbackFile)) {
      const content = fs.readFileSync(fallbackFile, 'utf8');
      return JSON.parse(content || '[]');
    }
  } catch (err) {
    console.warn('Fallback payslips read warning:', err.message);
  }
  return [];
};

const writeFallbackPayslips = (payslipsList) => {
  try {
    fs.writeFileSync(fallbackFile, JSON.stringify(payslipsList, null, 2), 'utf8');
  } catch (err) {
    console.error('Fallback payslips write error:', err.message);
  }
};

// ══════════════════════════════════════════════════════════════════════════
//  ADMIN ENDPOINTS
// ══════════════════════════════════════════════════════════════════════════

// 1. GET /api/payslips/admin/all — Fetch all uploaded payslips with Candidate details
router.get('/admin/all', async (req, res) => {
  try {
    const { candidateId, month, year, search } = req.query;

    let payslips = [];

    try {
      const whereClause = {};
      if (candidateId) whereClause.candidateId = candidateId;
      if (month && month !== 'All') whereClause.month = month;
      if (year && year !== 'All') whereClause.year = parseInt(year, 10);

      payslips = await prisma.payslip.findMany({
        where: whereClause,
        include: {
          candidate: {
            select: {
              id: true,
              onboardingId: true,
              fullName: true,
              email: true,
              role: true,
              department: true,
            },
          },
        },
        orderBy: [{ year: 'desc' }, { createdAt: 'desc' }],
      });
    } catch (dbErr) {
      console.warn('Prisma payslips query fallback:', dbErr.message);
      // Fallback from JSON file
      let fallbackList = readFallbackPayslips();

      // Read candidate metadata from fallback / DB if possible
      let candidatesMap = {};
      try {
        const candidates = await prisma.onboardingCandidate.findMany({
          select: { id: true, onboardingId: true, fullName: true, email: true, role: true, department: true }
        });
        candidates.forEach(c => { candidatesMap[c.id] = c; });
      } catch (_) {}

      payslips = fallbackList.map((p) => ({
        ...p,
        candidate: candidatesMap[p.candidateId] || p.candidate || {
          id: p.candidateId,
          onboardingId: p.candidateOnboardingId || 'N/A',
          fullName: p.candidateName || 'Employee',
          email: p.candidateEmail || '',
          role: p.candidateRole || 'Software Engineer',
          department: 'Engineering'
        }
      }));

      if (candidateId) payslips = payslips.filter((p) => p.candidateId === candidateId);
      if (month && month !== 'All') payslips = payslips.filter((p) => p.month === month);
      if (year && year !== 'All') payslips = payslips.filter((p) => p.year === parseInt(year, 10));
    }

    // Apply optional client search (Name or Onboarding ID)
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      payslips = payslips.filter(
        (p) =>
          p.candidate?.fullName?.toLowerCase().includes(q) ||
          p.candidate?.onboardingId?.toLowerCase().includes(q) ||
          p.fileName?.toLowerCase().includes(q) ||
          p.title?.toLowerCase().includes(q)
      );
    }

    // Compute helpful stats
    const currentYear = new Date().getFullYear();
    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    const currentMonthName = monthNames[new Date().getMonth()];

    const uniqueCandidates = new Set(payslips.map((p) => p.candidateId)).size;
    const currentMonthSlips = payslips.filter(
      (p) => p.month === currentMonthName && p.year === currentYear
    ).length;

    // Send lightweight list (strip huge fileBase64 unless explicitly downloading)
    const sanitizedPayslips = payslips.map(({ fileBase64, ...rest }) => ({
      ...rest,
      hasFile: Boolean(fileBase64 || rest.fileUrl),
    }));

    return res.status(200).json({
      success: true,
      data: sanitizedPayslips,
      stats: {
        totalSlips: payslips.length,
        currentMonthSlips,
        uniqueCandidates,
      },
    });
  } catch (err) {
    console.error('GET /api/payslips/admin/all error:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch payslips',
      error: err.message,
    });
  }
});

// 2. POST /api/payslips/upload — Upload or Replace Payslip PDF/Doc for a Candidate
router.post('/upload', async (req, res) => {
  try {
    const {
      candidateId,
      month,
      year,
      title,
      fileName,
      fileSize,
      fileBase64,
      netSalary,
      remarks,
      uploadedBy,
    } = req.body;

    if (!candidateId || !month || !year || !fileName || !fileBase64) {
      return res.status(400).json({
        success: false,
        error: 'candidateId, month, year, fileName, and fileBase64 are required fields.',
      });
    }

    const numericYear = parseInt(year, 10);
    const slipTitle = title?.trim() || `Payslip - ${month} ${numericYear}`;

    // Get candidate info for fallback record
    let candidateInfo = null;
    try {
      candidateInfo = await prisma.onboardingCandidate.findUnique({
        where: { id: candidateId },
        select: { id: true, onboardingId: true, fullName: true, email: true, role: true, department: true }
      });
    } catch (_) {}

    const payslipPayload = {
      id: `payslip_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      candidateId,
      month,
      year: numericYear,
      title: slipTitle,
      fileName,
      fileSize: fileSize || '500 KB',
      fileBase64,
      fileUrl: '',
      netSalary: netSalary ? String(netSalary).trim() : '',
      remarks: remarks?.trim() || '',
      uploadedBy: uploadedBy || 'Admin',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      candidate: candidateInfo,
      candidateName: candidateInfo?.fullName || '',
      candidateOnboardingId: candidateInfo?.onboardingId || '',
      candidateRole: candidateInfo?.role || '',
    };

    // Update Fallback File Storage
    try {
      const fallbackList = readFallbackPayslips();
      const existingIdx = fallbackList.findIndex(
        (p) => p.candidateId === candidateId && p.month === month && p.year === numericYear
      );
      if (existingIdx >= 0) {
        fallbackList[existingIdx] = { ...fallbackList[existingIdx], ...payslipPayload, id: fallbackList[existingIdx].id };
      } else {
        fallbackList.unshift(payslipPayload);
      }
      writeFallbackPayslips(fallbackList);
    } catch (fbErr) {
      console.warn('Fallback file write error:', fbErr.message);
    }

    // Try DB upsert
    let savedSlip = null;
    try {
      savedSlip = await prisma.payslip.upsert({
        where: {
          candidateId_month_year: {
            candidateId,
            month,
            year: numericYear,
          },
        },
        update: {
          title: slipTitle,
          fileName,
          fileSize: fileSize || '500 KB',
          fileBase64,
          netSalary: netSalary ? String(netSalary).trim() : '',
          remarks: remarks?.trim() || '',
          uploadedBy: uploadedBy || 'Admin',
          updatedAt: new Date(),
        },
        create: {
          candidateId,
          month,
          year: numericYear,
          title: slipTitle,
          fileName,
          fileSize: fileSize || '500 KB',
          fileBase64,
          fileUrl: '',
          netSalary: netSalary ? String(netSalary).trim() : '',
          remarks: remarks?.trim() || '',
          uploadedBy: uploadedBy || 'Admin',
        },
      });
    } catch (dbErr) {
      console.warn('Prisma payslip upsert fallback (DB offline):', dbErr.message);
      savedSlip = payslipPayload;
    }

    return res.status(200).json({
      success: true,
      message: `Payslip for ${month} ${numericYear} uploaded successfully!`,
      data: {
        id: savedSlip.id,
        candidateId: savedSlip.candidateId,
        month: savedSlip.month,
        year: savedSlip.year,
        title: savedSlip.title,
        fileName: savedSlip.fileName,
        fileSize: savedSlip.fileSize,
        netSalary: savedSlip.netSalary,
      },
    });
  } catch (err) {
    console.error('POST /api/payslips/upload error:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to upload payslip',
      error: err.message,
    });
  }
});

// 3. DELETE /api/payslips/:id — Delete Payslip
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Remove from fallback file
    try {
      const fallbackList = readFallbackPayslips();
      const updatedList = fallbackList.filter((p) => p.id !== id);
      writeFallbackPayslips(updatedList);
    } catch (_) {}

    // Remove from DB
    try {
      await prisma.payslip.delete({
        where: { id },
      });
    } catch (dbErr) {
      console.warn('Prisma payslip delete warning:', dbErr.message);
    }

    return res.status(200).json({
      success: true,
      message: 'Payslip deleted successfully',
    });
  } catch (err) {
    console.error('DELETE /api/payslips/:id error:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete payslip',
      error: err.message,
    });
  }
});

// ══════════════════════════════════════════════════════════════════════════
//  CANDIDATE PORTAL ENDPOINTS
// ══════════════════════════════════════════════════════════════════════════

// 4. GET /api/payslips/candidate/:candidateId — Fetch all payslips for logged-in candidate
router.get('/candidate/:candidateId', async (req, res) => {
  try {
    const { candidateId } = req.params;

    if (!candidateId) {
      return res.status(400).json({ success: false, message: 'Candidate ID is required' });
    }

    let slips = [];

    try {
      slips = await prisma.payslip.findMany({
        where: { candidateId },
        orderBy: [{ year: 'desc' }, { createdAt: 'desc' }],
        select: {
          id: true,
          candidateId: true,
          month: true,
          year: true,
          title: true,
          fileName: true,
          fileSize: true,
          netSalary: true,
          remarks: true,
          createdAt: true,
        },
      });
    } catch (dbErr) {
      console.warn('Prisma candidate payslips query fallback:', dbErr.message);
      const fallbackList = readFallbackPayslips();
      slips = fallbackList
        .filter((p) => p.candidateId === candidateId)
        .map(({ fileBase64, ...rest }) => rest);
    }

    return res.status(200).json({
      success: true,
      data: slips,
      count: slips.length,
    });
  } catch (err) {
    console.error('GET /api/payslips/candidate/:candidateId error:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve candidate payslips',
      error: err.message,
    });
  }
});

// 5. GET /api/payslips/download/:id — Download / Preview Payslip File (Includes fileBase64)
router.get('/download/:id', async (req, res) => {
  try {
    const { id } = req.params;

    let slip = null;

    try {
      slip = await prisma.payslip.findUnique({
        where: { id },
      });
    } catch (dbErr) {
      console.warn('Prisma payslip download fallback:', dbErr.message);
      const fallbackList = readFallbackPayslips();
      slip = fallbackList.find((p) => p.id === id);
    }

    if (!slip) {
      return res.status(404).json({
        success: false,
        message: 'Payslip not found',
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        id: slip.id,
        title: slip.title,
        fileName: slip.fileName,
        fileSize: slip.fileSize,
        fileBase64: slip.fileBase64,
        fileUrl: slip.fileUrl,
        month: slip.month,
        year: slip.year,
        netSalary: slip.netSalary,
      },
    });
  } catch (err) {
    console.error('GET /api/payslips/download/:id error:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to download payslip',
      error: err.message,
    });
  }
});

module.exports = router;

