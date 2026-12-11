import nodemailer from 'nodemailer';

const ROLE_VI_LABELS = {
  SYSTEM_ADMIN: 'Quản trị hệ thống',
  ASSET_MANAGER: 'Quản lý tài sản',
  DEPT_MANAGER: 'Trưởng phòng',
  EMPLOYEE: 'Nhân viên',
};

let cachedTransporter = null;
let cachedKey = '';

const getTransporter = () => {
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');

  if (!user || !pass) return null;

  const key = `${user}:${pass.length}`;
  if (cachedTransporter && cachedKey === key) {
    return cachedTransporter;
  }

  cachedTransporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });
  cachedKey = key;
  return cachedTransporter;
};

const formatVietnamTime = (date = new Date()) => {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
};

/**
 * Gửi email thông báo đăng nhập về Gmail cá nhân của người dùng (chạy nền, không làm chậm/lỗi luồng đăng nhập).
 */
export const sendLoginNotificationEmail = async ({
  toEmail,
  fullName,
  employeeCode,
  role,
  loginMethod = 'Mật khẩu',
  ipAddress = 'Không xác định',
  userAgent = 'Trình duyệt web',
}) => {
  try {
    if (!toEmail || !toEmail.includes('@')) return;

    // Bỏ qua các email nội bộ mẫu không tồn tại trên Internet để tránh bounce
    if (toEmail.toLowerCase().endsWith('@assetpulse.vn')) {
      return;
    }

    const transporter = getTransporter();
    if (!transporter) {
      console.log(
        `[Email] Bỏ qua gửi thông báo đăng nhập tới ${toEmail} (chưa cấu hình SMTP_USER / SMTP_PASS trong server/.env)`
      );
      return;
    }

    const sender = process.env.SMTP_USER.trim();
    const roleLabel = ROLE_VI_LABELS[role] || role;
    const loginTime = formatVietnamTime(new Date());
    const cleanIp = ipAddress.replace(/^::ffff:/, '');
    const shortAgent = userAgent.length > 120 ? `${userAgent.slice(0, 120)}...` : userAgent;

    const html = `
      <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background-color: #f8fafc; padding: 32px 16px; color: #0f172a;">
        <div style="max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
          <div style="background: #0f172a; padding: 24px 28px; color: #ffffff;">
            <div style="font-size: 18px; font-weight: 800; letter-spacing: -0.02em;">AssetPulse</div>
            <div style="font-size: 12px; color: #94a3b8; margin-top: 4px;">Hệ thống Quản lý Tài sản Cố định Doanh nghiệp</div>
          </div>

          <div style="padding: 28px;">
            <h2 style="margin: 0 0 12px 0; font-size: 18px; color: #0f172a;">Thông báo đăng nhập hệ thống</h2>
            <p style="margin: 0 0 18px 0; font-size: 14px; line-height: 1.6; color: #334155;">
              Xin chào <strong>${fullName}</strong> (${employeeCode}),<br/>
              Tài khoản của bạn vừa được đăng nhập thành công vào hệ thống <strong>AssetPulse</strong>.
            </p>

            <table style="width: 100%; border-collapse: collapse; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; font-size: 13px;">
              <tr>
                <td style="padding: 10px 14px; color: #64748b; border-bottom: 1px solid #e2e8f0; width: 38%;">Tài khoản Gmail</td>
                <td style="padding: 10px 14px; color: #0f172a; font-weight: 600; border-bottom: 1px solid #e2e8f0;">${toEmail}</td>
              </tr>
              <tr>
                <td style="padding: 10px 14px; color: #64748b; border-bottom: 1px solid #e2e8f0;">Vai trò</td>
                <td style="padding: 10px 14px; color: #0f172a; font-weight: 600; border-bottom: 1px solid #e2e8f0;">${roleLabel}</td>
              </tr>
              <tr>
                <td style="padding: 10px 14px; color: #64748b; border-bottom: 1px solid #e2e8f0;">Phương thức</td>
                <td style="padding: 10px 14px; color: #4f46e5; font-weight: 600; border-bottom: 1px solid #e2e8f0;">${loginMethod}</td>
              </tr>
              <tr>
                <td style="padding: 10px 14px; color: #64748b; border-bottom: 1px solid #e2e8f0;">Thời gian</td>
                <td style="padding: 10px 14px; color: #0f172a; font-weight: 600; border-bottom: 1px solid #e2e8f0;">${loginTime} (GMT+7)</td>
              </tr>
              <tr>
                <td style="padding: 10px 14px; color: #64748b; border-bottom: 1px solid #e2e8f0;">Địa chỉ IP</td>
                <td style="padding: 10px 14px; color: #0f172a; border-bottom: 1px solid #e2e8f0;">${cleanIp}</td>
              </tr>
              <tr>
                <td style="padding: 10px 14px; color: #64748b;">Thiết bị / Trình duyệt</td>
                <td style="padding: 10px 14px; color: #475569; font-size: 12px;">${shortAgent}</td>
              </tr>
            </table>

            <div style="margin-top: 20px; padding: 14px 16px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 12px; font-size: 12px; line-height: 1.6; color: #92400e;">
              <strong>Lưu ý bảo mật:</strong> Nếu đây không phải là bạn thực hiện đăng nhập, vui lòng liên hệ ngay với <strong>Quản trị hệ thống</strong> để khóa tài khoản và đổi mật khẩu kịp thời.
            </div>
          </div>

          <div style="padding: 16px 28px; border-top: 1px solid #f1f5f9; font-size: 11px; color: #94a3b8; text-align: center;">
            Email tự động từ hệ thống AssetPulse. Vui lòng không trả lời email này.
          </div>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: `"AssetPulse Hệ thống" <${sender}>`,
      to: toEmail,
      subject: '[AssetPulse] Thông báo tài khoản vừa đăng nhập vào hệ thống',
      html,
    });

    console.log(`[Email] Đã gửi thông báo đăng nhập thành công tới ${toEmail}`);
  } catch (error) {
    console.error(`[Email] Lỗi gửi email thông báo đăng nhập tới ${toEmail}:`, error.message);
  }
};
