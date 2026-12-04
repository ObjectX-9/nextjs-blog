const sans = "'PingFang SC','Microsoft YaHei','Noto Sans CJK SC',Arial,sans-serif";
const serif = "'Songti SC','Noto Serif CJK SC',SimSun,serif";
const mono = "'SFMono-Regular',Menlo,Consolas,monospace";
const background = "#f4f4f5";

const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => entities[character]);

function ticket({ subject, preheader, badge, heading, intro, content, footer }: {
  subject: string;
  preheader: string;
  badge: string;
  heading: string;
  intro: string;
  content: string;
  footer: string;
}) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="format-detection" content="telephone=no,date=no,address=no,email=no">
  <title>${escapeHtml(subject)}</title>
  <style>
    @media only screen and (min-width: 481px) {
      .inset { padding-left: 30px !important; padding-right: 30px !important; }
      .heading { font-size: 34px !important; line-height: 46px !important; }
      .code { font-size: 50px !important; letter-spacing: 7px !important; }
    }
    @media only screen and (max-width: 360px) {
      .inset { padding-left: 16px !important; padding-right: 16px !important; }
      .code { font-size: 32px !important; letter-spacing: 3px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${background};font-family:${sans};">
  <div aria-hidden="true" style="display:none;visibility:hidden;mso-hide:all;max-width:0;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${background}" style="width:100%;background-color:${background};">
    <tr><td align="center" style="padding:30px 12px;">
      <!--[if mso]><table role="presentation" width="520" cellspacing="0" cellpadding="0"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#171717" style="width:100%;max-width:520px;border:1px solid #303030;border-radius:18px;border-collapse:separate;background-color:#171717;">
        <tr><td class="inset" style="padding:24px 22px 0;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
            <tr>
              <td width="39" align="center" valign="middle" bgcolor="#ffffff" style="width:39px;height:39px;border-radius:10px;color:#171717;font-family:Arial,sans-serif;font-size:21px;font-weight:700;">X</td>
              <td valign="middle" style="padding-left:10px;">
                <p style="margin:0;color:#fafafa;font-family:${sans};font-size:16px;line-height:21px;font-weight:700;">ObjectX</p>
                <p style="margin:0;color:#bdbdbd;font-family:${sans};font-size:11px;line-height:17px;">垂类 Skills</p>
              </td>
              <td align="right" valign="middle" style="padding-left:8px;">
                <span style="display:inline-block;border:1px solid #545454;border-radius:5px;padding:3px 8px;color:#e5e5e5;font-family:${sans};font-size:11px;line-height:18px;white-space:nowrap;">${escapeHtml(badge)}</span>
              </td>
            </tr>
          </table>
        </td></tr>
        <tr><td class="inset" style="padding:23px 22px 19px;">
          <h1 class="heading" style="margin:0;color:#fafafa;font-family:${serif};font-size:28px;line-height:39px;font-weight:700;">${escapeHtml(heading)}</h1>
          <p style="margin:6px 0 0;color:#d1d1d1;font-family:${sans};font-size:14px;line-height:24px;">${escapeHtml(intro)}</p>
        </td></tr>
        <tr aria-hidden="true"><td>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
            <tr>
              <td width="9" height="18" bgcolor="${background}" style="width:9px;height:18px;border-radius:0 10px 10px 0;font-size:0;">&nbsp;</td>
              <td valign="middle" style="padding:0 7px;"><div style="height:0;border-top:1px dashed #636363;font-size:0;line-height:0;">&nbsp;</div></td>
              <td width="9" height="18" bgcolor="${background}" style="width:9px;height:18px;border-radius:10px 0 0 10px;font-size:0;">&nbsp;</td>
            </tr>
          </table>
        </td></tr>
        <tr><td class="inset" style="padding:16px 22px 27px;">${content}</td></tr>
      </table>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:520px;">
        <tr><td class="inset" align="left" style="padding:14px 22px 0;color:#525252;font-family:${sans};font-size:12px;line-height:21px;">${footer}</td></tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td></tr>
  </table>
</body>
</html>`;
}

export function skillLoginEmail(code: string, expiresInMinutes: number) {
  const subject = "ObjectX 垂类 Skills 登录验证码";
  const safety = "请勿向他人透露验证码。如果你没有发起此次登录，可以忽略此邮件。";
  return {
    subject,
    text: `你的登录验证码是 ${code}，${expiresInMinutes} 分钟内有效。\n\n${safety}`,
    html: ticket({
      subject,
      preheader: `请在 ObjectX 输入验证码，${expiresInMinutes} 分钟内有效。`,
      badge: "登录凭证",
      heading: "邮箱登录验证码",
      intro: "回到 ObjectX 垂类 Skills 页面，输入下方 6 位验证码。",
      content: `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#f5f5f4"
        style="width:100%;background-color:#f5f5f4;border-radius:12px;border-collapse:separate;">
        <tr>
          <td align="center" style="padding:18px 12px 16px;">
            <p style="margin:0;color:#454545;font-family:${sans};font-size:12px;line-height:20px;font-weight:600;letter-spacing:1px;">一次性验证码</p>
            <p class="code" dir="ltr" style="margin:3px 0 9px;color:#171717;font-family:${mono};font-size:40px;line-height:1.25;font-weight:700;letter-spacing:5px;white-space:nowrap;">${escapeHtml(code)}</p>
            <span style="display:inline-block;padding:3px 10px;border:1px solid #d9d9d8;border-radius:14px;color:#404040;font-family:${sans};font-size:12px;line-height:18px;">${expiresInMinutes} 分钟内有效</span>
          </td>
        </tr>
      </table>`,
      footer: escapeHtml(safety),
    }),
  };
}

const receiptDate = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai", dateStyle: "medium", timeStyle: "medium", hourCycle: "h23",
});

function receiptTime(value?: Date) {
  return value instanceof Date && Number.isFinite(value.getTime()) ? `${receiptDate.format(value)}（北京时间）` : "";
}

export function skillPurchaseEmail({ product, amount, orderId, email, createdAt, paidAt, tradeNo, downloadUrl, downloadExpiresAt, recoveryUrl }: {
  product: string;
  amount: string;
  orderId: string;
  email: string;
  createdAt: Date;
  paidAt?: Date;
  tradeNo?: string;
  downloadUrl: string;
  downloadExpiresAt?: Date;
  recoveryUrl?: string;
}) {
  const subject = "ObjectX 垂类 Skills · 购买成功，可下载 ZIP";
  const expiry = receiptTime(downloadExpiresAt);
  const instruction = expiry ? `点击下方按钮直接下载 ZIP。链接有效至 ${expiry}。` : "已登录即可下载 ZIP。换设备时请先用这个邮箱验证登录。";
  const action = "下载 ZIP";
  const gettingStarted = [
    "1. 下载并解压 ZIP，阅读包内的 SKILL.md 或 README.md。",
    "2. 把完整文件夹放进 Codex 可以读取的工作区。",
    "3. 告诉 Codex 文件夹路径，请它先阅读 Skill 说明，再按你的目标执行任务。",
  ];
  const details = [
    { label: "支付方式", value: "支付宝网页支付" },
    { label: "付款确认时间", value: receiptTime(paidAt) },
    { label: "下单时间", value: receiptTime(createdAt) },
    { label: "购买邮箱", value: email },
    { label: "订单号", value: orderId, reference: true },
    { label: "支付流水号", value: tradeNo ?? "", reference: true },
  ].filter(({ value }) => value);
  const footer = recoveryUrl
    ? `链接过期后，可在 <a href="${escapeHtml(recoveryUrl)}" style="color:#171717;text-decoration:underline;">我的订单</a> 用订单号和购买邮箱重新发送购买凭证。`
    : "也可以在 ObjectX 的「我的订单」中重新下载。";

  return {
    subject,
    text: `已购买：${product}\n实付：${amount}\n${details.map(({ label, value }) => `${label}  ${value}`).join("\n")}\n\n${instruction}\n${action}：${downloadUrl}`
      + `\n\n下载后怎么使用\n${gettingStarted.join("\n")}\n生成图片或视频时，请按商品说明配置相应工具和模型，相关服务费用由对应平台收取。`
      + (recoveryUrl ? `\n\n链接过期后可在 ${recoveryUrl} 重新发送购买凭证。` : ""),
    html: ticket({
      subject,
      preheader: "支付宝付款已确认，可以下载已购 Skill。",
      badge: "购买凭证",
      heading: "你的 Skill 可以下载了",
      intro: instruction,
      content: `<p style="margin:0;color:#bdbdbd;font-family:${sans};font-size:12px;line-height:20px;">已购买</p>
        <p style="margin:4px 0 14px;color:#fafafa;font-family:${sans};font-size:18px;line-height:27px;font-weight:700;word-break:break-word;">${escapeHtml(product)}</p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:18px;">
          <tr><td align="center" bgcolor="#ffffff" style="border-radius:9px;">
            <a href="${escapeHtml(downloadUrl)}" style="display:block;padding:12px 16px;color:#171717;font-family:${sans};font-size:15px;line-height:22px;font-weight:700;text-decoration:none;">${action}</a>
          </td></tr>
        </table>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td valign="middle" style="padding:9px 0;border-top:1px solid #3a3a3a;color:#bdbdbd;font-family:${sans};font-size:12px;">实付金额</td>
            <td align="right" style="padding:9px 0 9px 10px;border-top:1px solid #3a3a3a;color:#ffffff;font-family:${sans};font-size:25px;font-weight:700;">${escapeHtml(amount)}</td>
          </tr>
          ${details.map(({ label, value, reference }) => `<tr>
            <td valign="top" style="padding:9px 0;border-top:1px solid #3a3a3a;color:#bdbdbd;font-family:${sans};font-size:12px;line-height:20px;white-space:nowrap;">${escapeHtml(label)}</td>
            <td align="right" style="padding:9px 0 9px 12px;border-top:1px solid #3a3a3a;color:#fafafa;font-family:${reference ? mono : sans};font-size:${reference ? 11 : 13}px;line-height:20px;word-break:${reference ? "break-all" : "break-word"};">${escapeHtml(value)}</td>
          </tr>`).join("")}
        </table>
        <div style="margin-top:18px;padding-top:16px;border-top:1px dashed #636363;">
          <p style="margin:0 0 10px;color:#fafafa;font-family:${sans};font-size:14px;line-height:22px;font-weight:700;">下载后怎么使用</p>
          ${gettingStarted.map((step) => `<p style="margin:0 0 8px;color:#d4d4d4;font-family:${sans};font-size:12px;line-height:21px;">${escapeHtml(step)}</p>`).join("")}
          <p style="margin:12px 0 0;color:#bdbdbd;font-family:${sans};font-size:12px;line-height:21px;">生成图片或视频时，请按商品说明配置相应工具和模型，相关服务费用由对应平台收取。</p>
        </div>`,
      footer,
    }),
  };
}
