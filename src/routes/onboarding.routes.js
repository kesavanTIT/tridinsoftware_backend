const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const path = require('path');
const fs = require('fs');
const nodemailer = require('nodemailer');

// Initialize ZeptoMail Transporter
const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.zeptomail.in',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: false,
    auth: {
      user: process.env.SMTP_USER || 'emailapikey',
      pass: process.env.SMTP_PASS,
    },
  });
};

// Helper: Send ZeptoMail Notification to HR & Candidate
const sendOnboardingEmailNotification = async (candidate, docsCount) => {
  try {
    const transporter = createTransporter();
    const fromAddress = process.env.SMTP_FROM || 'career@tridinsoftware.com';
    const fromName = process.env.SMTP_FROM_NAME || 'Tridin Software Careers';

    // 1. Send Confirmation Email to Candidate
    await transporter.sendMail({
      from: `"${fromName}" <${fromAddress}>`,
      to: candidate.email,
      replyTo: fromAddress,
      subject: `Onboarding Documents Received - ${candidate.fullName} [${candidate.onboardingId}]`,
      html: `
        <div style="font-family: Arial, sans-serif; background-color: #f8fafc; padding: 25px; color: #0f172a;">
          <div style="max-w: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; padding: 30px; border: 1px solid #e2e8f0; box-shadow: 0 10px 25px rgba(0,0,0,0.05);">
            <h2 style="color: #0062E6; margin-top: 0;">Tridin Software Private Limited</h2>
            <h3 style="color: #0f172a;">Onboarding Documents Successfully Received!</h3>
            <p>Dear <strong>${candidate.fullName}</strong>,</p>
            <p>We have successfully received your onboarding profile and <strong>${docsCount} verification documents</strong> for the position of <strong>${candidate.role}</strong>.</p>
            
            <div style="background: #0f172a; color: #ffffff; padding: 20px; border-radius: 12px; margin: 20px 0; text-align: center;">
              <span style="font-size: 12px; color: #94a3b8; display: block;">YOUR ONBOARDING REFERENCE TRACKING ID</span>
              <strong style="font-size: 24px; color: #00C6FF; letter-spacing: 2px;">${candidate.onboardingId}</strong>
            </div>

            <p>Our HR compliance team will review your submitted documents and verify your credentials. You will be notified once the verification process is completed.</p>
            
            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 25px 0;" />
            <p style="font-size: 12px; color: #64748b;">Best regards,<br/><strong>HR Compliance & Recruitment Team</strong><br/>Tridin Software Private Limited</p>
          </div>
        </div>
      `,
    });

    // 2. Send Notification Email to HR Notification Recipient
    const hrRecipient = process.env.HR_NOTIFICATION_EMAIL || 'career@tridinsoftware.com';
    await transporter.sendMail({
      from: `"${fromName}" <${fromAddress}>`,
      to: hrRecipient,
      subject: `🚀 New Employee Onboarding Documents Submitted: ${candidate.fullName} (${candidate.role})`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; background-color: #0f172a; color: #ffffff;">
          <h2 style="color: #00C6FF;">New Onboarding Record Created!</h2>
          <p><strong>Candidate Name:</strong> ${candidate.fullName}</p>
          <p><strong>Reference ID:</strong> ${candidate.onboardingId}</p>
          <p><strong>Email:</strong> ${candidate.email}</p>
          <p><strong>Phone:</strong> ${candidate.phone}</p>
          <p><strong>Role:</strong> ${candidate.role}</p>
          <p><strong>PAN:</strong> ${candidate.panNumber}</p>
          <p><strong>Aadhar:</strong> ${candidate.aadharNumber}</p>
          <p><strong>Uploaded Files Count:</strong> ${docsCount}</p>
          <p style="color: #10b981;">Log in to the HR Onboarding Portal to inspect and verify candidate documents.</p>
        </div>
      `,
    });
  } catch (err) {
    console.error('ZeptoMail Onboarding Notification Error:', err.message);
  }
};

// Helper: Send Welcome & Credentials Email directly to Candidate
const sendCandidateCredentialsEmail = async (candidate) => {
  try {
    const transporter = createTransporter();
    const fromAddress = process.env.SMTP_FROM || 'career@tridinsoftware.com';
    const fromName = process.env.SMTP_FROM_NAME || 'Tridin Software Careers';
    const portalUrl = process.env.CANDIDATE_PORTAL_URL || 'https://onboarding.tridinsoftware.com/';

    const logoPath = path.join(__dirname, '../assets/Tridin_Software_Logo_Transparent.png');
    const attachments = [];
    let logoSrc = 'https://onboarding.tridinsoftware.com/Tridin_Software_Logo_Transparent.png';

    if (fs.existsSync(logoPath)) {
      attachments.push({
        filename: 'Tridin_Software_Logo_Transparent.png',
        path: logoPath,
        cid: 'tridin_logo',
      });
      logoSrc = 'cid:tridin_logo';
    }

    await transporter.sendMail({
      from: `"${fromName}" <${fromAddress}>`,
      to: candidate.email,
      replyTo: fromAddress,
      subject: `🎉 Employee Onboarding Credentials Issued - ${candidate.fullName} [${candidate.onboardingId}]`,
      attachments,
      html: `
        <div style="font-family: Arial, sans-serif; color: #333333; line-height: 1.6; max-width: 600px; margin: 0 auto; padding: 20px;">
          
          <h2 style="color: #0284c7; font-size: 20px; margin-bottom: 20px;">Tridin Software Private Limited</h2>
          
          <p>Dear <strong>${candidate.fullName}</strong>,</p>
          <p>
            Welcome to <strong>Tridin Software</strong>! Your candidate onboarding login credentials for the position of <strong>${candidate.role}</strong> have been successfully generated by our HR team.
          </p>
          <p>
            Please use the official credentials below to log into the Onboarding Portal and upload your verification documents (Identity, Marksheets, Certificates, Bank details).
          </p>
          
          <div style="background-color: #f1f5f9; padding: 20px; border-left: 4px solid #0284c7; margin: 25px 0;">
            <p style="margin: 0 0 10px 0;"><strong>EMPLOYEE ID (LOGIN ID):</strong> <span style="color: #0284c7; font-size: 16px;">${candidate.onboardingId}</span></p>
            <p style="margin: 0 0 10px 0;"><strong>LOGIN PASSWORD:</strong> <span style="font-family: monospace; font-size: 16px; color: #16a34a;">${candidate.password}</span></p>
            <p style="margin: 0;"><strong>PORTAL URL:</strong> <a href="${portalUrl}" style="color: #0284c7;">${portalUrl}</a></p>
          </div>

          <p>
            <a href="${portalUrl}" style="background-color: #0284c7; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 4px; font-weight: bold; display: inline-block;">Log In to Onboarding Portal</a>
          </p>

          <br/>
          <p style="margin: 0 0 15px 0;">Best regards,</p>
          
          <div style="margin-top: 10px;">
            <img src="${logoSrc}" alt="Tridin Logo" width="120" style="display: block; max-width: 120px; height: auto; margin-bottom: 10px;" />
            <strong style="color: #0f172a; font-size: 14px; text-transform: uppercase;">HR Onboarding Team</strong><br/>
            <span style="font-size: 13px; color: #475569;">Tridin Software Private Limited</span><br/>
            <a href="mailto:career@tridinsoftware.com" style="color: #64748b; font-size: 12px; text-decoration: none;">career@tridinsoftware.com</a><br/>
            <a href="https://www.tridinsoftware.com" style="color: #0ea5e9; text-decoration: none; font-size: 12px;">www.tridinsoftware.com</a>
          </div>
          
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 30px 0 20px 0;" />
          <p style="font-size: 11px; color: #94a3b8; text-align: center; margin: 0;">
            &copy; Tridin Software Private Limited. All rights reserved.
          </p>
        </div>
      `,
    });
  } catch (err) {
    console.error('ZeptoMail Candidate Credentials Email Error:', err.message);
  }
};

// Helper: Generate next sequential Employee ID (Format: TD2201, TD2202, TD2203...)
const generateNextEmpId = async () => {
  const candidates = await prisma.onboardingCandidate.findMany({
    select: { onboardingId: true },
  });
  let maxNumber = 2200; // Base number so first generated is TD2201
  candidates.forEach((c) => {
    if (c.onboardingId) {
      const match = c.onboardingId.match(/^TD(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxNumber) {
          maxNumber = num;
        }
      }
    }
  });
  return `TD${maxNumber + 1}`;
};

// 1. Submit New Onboarding Candidate Profile & Documents
router.post('/submit', async (req, res) => {
  try {
    const { candidateId, personalInfo, documents } = req.body;

    if (!personalInfo || !personalInfo.fullName || !personalInfo.email) {
      return res.status(400).json({
        success: false,
        error: 'Missing required personal details (Full Name and Email).',
      });
    }

    const cleanEmail = personalInfo.email.trim().toLowerCase();
    const onboardingId = await generateNextEmpId();

    // Check if candidate already exists by ID (when logged in) or email (case-insensitive)
    let existingCandidate = null;
    if (candidateId) {
      existingCandidate = await prisma.onboardingCandidate.findUnique({
        where: { id: candidateId },
      });
    }
    if (!existingCandidate) {
      existingCandidate = await prisma.onboardingCandidate.findFirst({
        where: { email: { equals: cleanEmail, mode: 'insensitive' } },
      });
    }

    if (!existingCandidate && (!personalInfo.phone || !personalInfo.panNumber || !personalInfo.aadharNumber)) {
      return res.status(400).json({
        success: false,
        error: 'Missing required personal details (Full Name, Email, Phone, PAN, Aadhar).',
      });
    }

    let candidate;

    if (existingCandidate) {
      const existingDocs = await prisma.onboardingDocument.findMany({
        where: { candidateId: existingCandidate.id },
      });

      const incomingHasAgreements = (documents || []).some((d) => d.category === 'Agreements');

      // Delete previous non-agreement documents (and agreements only if re-submitted together)
      await prisma.onboardingDocument.deleteMany({
        where: incomingHasAgreements
          ? { candidateId: existingCandidate.id }
          : { candidateId: existingCandidate.id, category: { not: 'Agreements' } },
      });

      const existingBase64Map = {};
      existingDocs.forEach((d) => {
        existingBase64Map[`${d.category}_${d.type}`] = d.fileBase64;
      });

      candidate = await prisma.onboardingCandidate.update({
        where: { id: existingCandidate.id },
        data: {
          fullName: personalInfo.fullName,
          phone: personalInfo.phone || existingCandidate.phone || '',
          role: personalInfo.role || existingCandidate.role || 'Software Engineer',
          department: 'Engineering',
          joiningDate: personalInfo.joiningDate || existingCandidate.joiningDate || '',
          dob: personalInfo.dob || existingCandidate.dob || '',
          gender: personalInfo.gender || existingCandidate.gender || 'Male',
          bloodGroup: personalInfo.bloodGroup || existingCandidate.bloodGroup || 'O+',
          currentAddress: personalInfo.currentAddress || existingCandidate.currentAddress || '',
          permanentAddress: personalInfo.permanentAddress || existingCandidate.permanentAddress || '',
          emergencyContactName: personalInfo.emergencyContactName || existingCandidate.emergencyContactName || '',
          emergencyContactPhone: personalInfo.emergencyContactPhone || existingCandidate.emergencyContactPhone || '',
          bankName: personalInfo.bankName || existingCandidate.bankName || '',
          accountNumber: personalInfo.accountNumber || existingCandidate.accountNumber || '',
          ifscCode: personalInfo.ifscCode || existingCandidate.ifscCode || '',
          panNumber: personalInfo.panNumber || existingCandidate.panNumber || '',
          aadharNumber: personalInfo.aadharNumber || existingCandidate.aadharNumber || '',
          status: 'Pending',
          documents: {
            create: (documents || [])
              .filter((doc) => incomingHasAgreements || doc.category !== 'Agreements')
              .map((doc) => ({
                category: doc.category,
                type: doc.type,
                name: doc.name,
                size: doc.size || '1.0 MB',
                fileUrl: doc.fileUrl || '',
                fileBase64: doc.fileBase64 || existingBase64Map[`${doc.category}_${doc.type}`] || '',
                status: 'Pending',
              })),
          },
        },
        include: {
          documents: true,
        },
      });
    } else {
      // Create new candidate
      candidate = await prisma.onboardingCandidate.create({
        data: {
          onboardingId,
          fullName: personalInfo.fullName,
          email: cleanEmail,
          phone: personalInfo.phone,
          role: personalInfo.role || 'Software Engineer',
          department: 'Engineering',
          joiningDate: personalInfo.joiningDate || '',
          dob: personalInfo.dob || '',
          gender: personalInfo.gender || 'Male',
          bloodGroup: personalInfo.bloodGroup || 'O+',
          currentAddress: personalInfo.currentAddress || '',
          permanentAddress: personalInfo.permanentAddress || '',
          emergencyContactName: personalInfo.emergencyContactName || '',
          emergencyContactPhone: personalInfo.emergencyContactPhone || '',
          bankName: personalInfo.bankName || '',
          accountNumber: personalInfo.accountNumber || '',
          ifscCode: personalInfo.ifscCode || '',
          panNumber: personalInfo.panNumber,
          aadharNumber: personalInfo.aadharNumber,
          status: 'Pending',
          documents: {
            create: (documents || []).map((doc) => ({
              category: doc.category,
              type: doc.type,
              name: doc.name,
              size: doc.size || '1.0 MB',
              fileUrl: doc.fileUrl || '',
              fileBase64: doc.fileBase64 || '',
              status: 'Pending',
            })),
          },
        },
        include: {
          documents: true,
        },
      });
    }

    // Send Async Email Notification (caught so email errors never block response)
    sendOnboardingEmailNotification(candidate, candidate.documents.length).catch((emailErr) => {
      console.error('ZeptoMail background email sending failed:', emailErr);
    });

    res.status(201).json({
      success: true,
      message: 'Onboarding profile & documents successfully submitted!',
      data: candidate,
    });
  } catch (err) {
    console.error('Error submitting onboarding data:', err);
    res.status(500).json({
      success: false,
      error: err.message || 'Failed to submit onboarding data.',
    });
  }
});

// Helper: Recalculate parent candidate overall verification status
const recalculateCandidateStatus = async (candidateId) => {
  const allCandidateDocs = await prisma.onboardingDocument.findMany({
    where: { candidateId },
  });

  let newCandidateStatus = 'Pending';
  if (allCandidateDocs.length > 0) {
    const allApproved = allCandidateDocs.every((d) => d.status === 'Approved');
    const hasRejected = allCandidateDocs.some((d) => d.status === 'Rejected');
    if (allApproved) newCandidateStatus = 'Verified';
    else if (hasRejected) newCandidateStatus = 'Action Required';
  }

  await prisma.onboardingCandidate.update({
    where: { id: candidateId },
    data: { status: newCandidateStatus },
  });

  return newCandidateStatus;
};

// 1.5 Upload / Replace Candidate Agreements & Policies (Employment Agreement, Letter of Authorization, Policy Document)
router.post('/upload-agreements', async (req, res) => {
  try {
    const { candidateId, documents } = req.body;

    if (!candidateId || !Array.isArray(documents) || !documents.length) {
      return res.status(400).json({
        success: false,
        error: 'Candidate ID and documents are required.',
      });
    }

    const candidate = await prisma.onboardingCandidate.findUnique({
      where: { id: candidateId },
    });

    if (!candidate) {
      return res.status(404).json({
        success: false,
        error: 'Candidate profile not found.',
      });
    }

    const savedDocs = [];
    for (const doc of documents) {
      if (!doc?.type || !doc?.name || !doc?.fileBase64) {
        return res.status(400).json({
          success: false,
          error: 'Each document must include type, name, and fileBase64.',
        });
      }

      const existingDocs = await prisma.onboardingDocument.findMany({
        where: {
          candidateId,
          category: 'Agreements',
          type: doc.type,
        },
        orderBy: { updatedAt: 'desc' },
      });

      if (existingDocs.length > 0) {
        const [primaryDoc, ...staleDuplicates] = existingDocs;
        if (staleDuplicates.length > 0) {
          await prisma.onboardingDocument.deleteMany({
            where: { id: { in: staleDuplicates.map((d) => d.id) } },
          });
        }
        const updated = await prisma.onboardingDocument.update({
          where: { id: primaryDoc.id },
          data: {
            name: doc.name,
            size: doc.size || '1.0 MB',
            fileBase64: doc.fileBase64,
            status: 'Pending',
            remark: null,
          },
        });
        savedDocs.push(updated);
      } else {
        const created = await prisma.onboardingDocument.create({
          data: {
            candidateId,
            category: 'Agreements',
            type: doc.type, // 'Policy Document', 'Letter of Authorization', 'Employment Agreement'
            name: doc.name,
            size: doc.size || '1.0 MB',
            fileBase64: doc.fileBase64,
            status: 'Pending',
          },
        });
        savedDocs.push(created);
      }
    }

    await recalculateCandidateStatus(candidateId);

    const allDocuments = await prisma.onboardingDocument.findMany({
      where: { candidateId },
      orderBy: { updatedAt: 'desc' },
    });

    res.status(201).json({
      success: true,
      message: 'Document uploaded successfully!',
      data: savedDocs,
      allDocuments,
    });
  } catch (err) {
    console.error('Error uploading agreements:', err);
    res.status(500).json({
      success: false,
      error: err.message || 'Failed to upload agreements.',
    });
  }
});

// 1.6 Get Latest Documents & Status for a Candidate
router.get('/candidate/:candidateId/documents', async (req, res) => {
  try {
    const { candidateId } = req.params;
    const candidate = await prisma.onboardingCandidate.findUnique({
      where: { id: candidateId },
      include: {
        documents: {
          orderBy: { updatedAt: 'desc' },
        },
      },
    });

    if (!candidate) {
      return res.status(404).json({
        success: false,
        error: 'Candidate not found.',
      });
    }

    const { password, ...safeCandidate } = candidate;
    res.status(200).json({
      success: true,
      data: safeCandidate,
      documents: candidate.documents || [],
    });
  } catch (err) {
    console.error('Error fetching candidate documents:', err);
    res.status(500).json({
      success: false,
      error: err.message || 'Failed to fetch candidate documents.',
    });
  }
});

// 2. Track Candidate Status by Onboarding ID or Email
router.get('/track/:query', async (req, res) => {
  try {
    const { query } = req.params;
    const cleanQuery = query.trim().toLowerCase();

    const candidate = await prisma.onboardingCandidate.findFirst({
      where: {
        OR: [
          { onboardingId: { equals: query, mode: 'insensitive' } },
          { email: { equals: cleanQuery, mode: 'insensitive' } },
          { fullName: { contains: cleanQuery, mode: 'insensitive' } },
        ],
      },
      include: {
        documents: true,
      },
    });

    if (!candidate) {
      return res.status(404).json({
        success: false,
        error: 'No onboarding record found matching query.',
      });
    }

    res.status(200).json({
      success: true,
      data: candidate,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err.message || 'Failed to query onboarding record.',
    });
  }
});

// 3. Get All Onboarding Records for HR Admin
router.get('/all', async (req, res) => {
  try {
    const candidates = await prisma.onboardingCandidate.findMany({
      orderBy: { createdAt: 'desc' },
      include: { documents: true },
    });

    res.status(200).json({
      success: true,
      count: candidates.length,
      data: candidates,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err.message || 'Failed to fetch onboarding records.',
    });
  }
});

// 4. Update Document Verification Status (Approve / Reject)
router.post('/verify-doc', async (req, res) => {
  try {
    const { docId, status, remark } = req.body;

    if (!docId || !status) {
      return res.status(400).json({ success: false, error: 'docId and status are required' });
    }

    const updatedDoc = await prisma.onboardingDocument.update({
      where: { id: docId },
      data: {
        status,
        remark: remark || null,
      },
    });

    // Recalculate parent candidate status
    await recalculateCandidateStatus(updatedDoc.candidateId);

    res.status(200).json({
      success: true,
      message: `Document status updated to ${status}`,
      data: updatedDoc,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err.message || 'Failed to update document status.',
    });
  }
});

// 5. Admin Endpoint: Create Candidate Profile with Credentials (ID format: Tridin-2026-XXXX)
router.post('/candidate/create', async (req, res) => {
  try {
    const { fullName, email, phone, role, password, candidateId } = req.body;

    if (!fullName || !email) {
      return res.status(400).json({
        success: false,
        error: 'Candidate Full Name and Email are required.',
      });
    }

    const year = new Date().getFullYear();
    const onboardingId = (candidateId && candidateId.trim()) ? candidateId.trim() : await generateNextEmpId();
    const candidatePassword = password && password.trim() ? password.trim() : `Tridin@${year}`;

    // Check if candidate with email already exists
    const existing = await prisma.onboardingCandidate.findUnique({
      where: { email: email.trim().toLowerCase() },
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        error: `Candidate with email "${email}" already exists.`,
      });
    }

    const newCandidate = await prisma.onboardingCandidate.create({
      data: {
        onboardingId,
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone ? phone.trim() : '',
        role: role ? role.trim() : 'Software Engineer',
        password: candidatePassword,
        status: 'Pending',
      },
      include: {
        documents: true,
      },
    });

    // Send Async Email Notification to Candidate with Credentials
    sendCandidateCredentialsEmail(newCandidate).catch((emailErr) => {
      console.error('ZeptoMail background credential email failed:', emailErr);
    });

    res.status(201).json({
      success: true,
      message: `Candidate created successfully & credentials emailed to ${email.trim().toLowerCase()} (Employee ID: ${onboardingId})`,
      data: newCandidate,
    });
  } catch (err) {
    console.error('Error creating candidate credentials:', err);
    res.status(500).json({
      success: false,
      error: err.message || 'Failed to create candidate credentials.',
    });
  }
});

// 6. Candidate Login Endpoint (Authenticates by Email or Onboarding ID + Password)
router.post('/login', async (req, res) => {
  try {
    const { identifier, password } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        error: 'Employee ID and Password are required.',
      });
    }

    const cleanIdentifier = identifier.trim().toLowerCase();
    const candidate = await prisma.onboardingCandidate.findFirst({
      where: {
        OR: [
          { onboardingId: { equals: identifier.trim(), mode: 'insensitive' } },
          { email: { equals: cleanIdentifier, mode: 'insensitive' } },
        ],
      },
      include: {
        documents: true,
      },
    });

    if (!candidate) {
      return res.status(401).json({
        success: false,
        error: 'Invalid Credentials. No candidate account found with this Employee ID.',
      });
    }

    // Verify Password
    if (candidate.password !== password.trim()) {
      return res.status(401).json({
        success: false,
        error: 'Invalid Credentials. Incorrect Password.',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Login successful!',
      data: candidate,
    });
  } catch (err) {
    console.error('Error logging in candidate:', err);
    res.status(500).json({
      success: false,
      error: err.message || 'Failed to authenticate candidate.',
    });
  }
});

// 7. Admin Endpoint: Reset Candidate Password
router.post('/candidate/reset-password', async (req, res) => {
  try {
    const { candidateId, newPassword } = req.body;

    if (!candidateId || !newPassword) {
      return res.status(400).json({
        success: false,
        error: 'candidateId and newPassword are required.',
      });
    }

    const updatedCandidate = await prisma.onboardingCandidate.update({
      where: { id: candidateId },
      data: { password: newPassword.trim() },
    });

    res.status(200).json({
      success: true,
      message: `Password updated successfully for candidate ${updatedCandidate.fullName}`,
      data: updatedCandidate,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err.message || 'Failed to reset candidate password.',
    });
  }
});

// 8. Delete Candidate Document
router.delete('/document/:docId', async (req, res) => {
  try {
    const { docId } = req.params;

    const doc = await prisma.onboardingDocument.findUnique({
      where: { id: docId },
    });

    if (!doc) {
      return res.status(404).json({ success: false, error: 'Document not found.' });
    }

    await prisma.onboardingDocument.delete({
      where: { id: docId },
    });

    await recalculateCandidateStatus(doc.candidateId);

    const updatedCandidate = await prisma.onboardingCandidate.findUnique({
      where: { id: doc.candidateId },
      include: {
        documents: {
          orderBy: { updatedAt: 'desc' },
        },
      },
    });

    res.status(200).json({
      success: true,
      message: 'Document deleted successfully.',
      data: updatedCandidate,
    });
  } catch (err) {
    console.error('Error deleting document:', err);
    res.status(500).json({
      success: false,
      error: err.message || 'Failed to delete document.',
    });
  }
});

// 9. Replace / Edit Candidate Document
router.post('/document/replace', async (req, res) => {
  try {
    const { docId, name, size, fileBase64 } = req.body;

    if (!docId || !fileBase64) {
      return res.status(400).json({ success: false, error: 'docId and fileBase64 are required.' });
    }

    const updatedDoc = await prisma.onboardingDocument.update({
      where: { id: docId },
      data: {
        name: name || 'updated_document.pdf',
        size: size || '1.0 MB',
        fileBase64,
        status: 'Pending',
        remark: null,
      },
    });

    await recalculateCandidateStatus(updatedDoc.candidateId);

    res.status(200).json({
      success: true,
      message: 'Document replaced successfully.',
      data: updatedDoc,
    });
  } catch (err) {
    console.error('Error replacing document:', err);
    res.status(500).json({
      success: false,
      error: err.message || 'Failed to replace document.',
    });
  }
});

// 10. Delete Onboarding Candidate & All Associated Documents
router.delete('/candidate/:candidateId', async (req, res) => {
  try {
    const { candidateId } = req.params;

    const candidate = await prisma.onboardingCandidate.findUnique({
      where: { id: candidateId },
    });

    if (!candidate) {
      return res.status(404).json({ success: false, error: 'Candidate onboarding record not found.' });
    }

    await prisma.onboardingCandidate.delete({
      where: { id: candidateId },
    });

    res.status(200).json({
      success: true,
      message: `Candidate onboarding profile for ${candidate.fullName} deleted successfully.`,
    });
  } catch (err) {
    console.error('Error deleting candidate:', err);
    res.status(500).json({
      success: false,
      error: err.message || 'Failed to delete candidate onboarding profile.',
    });
  }
});

module.exports = router;


