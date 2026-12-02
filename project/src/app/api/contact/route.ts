import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase";
import {
  sendEmail,
  buildContactNotificationEmail,
  buildContactAutoReplyEmail,
} from "@/lib/mail";
import { checkRateLimit } from "@/lib/rate-limit";

const contactSchema = z.object({
  full_name: z
    .string({
      required_error: "Vui lòng nhập họ và tên (ít nhất 2 ký tự).",
      invalid_type_error: "Vui lòng nhập họ và tên (ít nhất 2 ký tự).",
    })
    .trim()
    .min(2, "Vui lòng nhập họ và tên (ít nhất 2 ký tự).")
    .max(100, "Họ và tên không được vượt quá 100 ký tự."),
  email: z
    .string({
      required_error: "Vui lòng nhập địa chỉ email.",
      invalid_type_error: "Vui lòng nhập địa chỉ email.",
    })
    .trim()
    .min(1, "Vui lòng nhập địa chỉ email.")
    .max(254, "Địa chỉ email không được vượt quá 254 ký tự.")
    .email("Địa chỉ email không đúng định dạng."),
  phone: z
    .string({ invalid_type_error: "Thông tin số điện thoại không hợp lệ." })
    .trim()
    .max(30, "Số điện thoại không được vượt quá 30 ký tự.")
    .optional(),
  subject: z
    .string({ invalid_type_error: "Thông tin chủ đề không hợp lệ." })
    .trim()
    .max(150, "Chủ đề không được vượt quá 150 ký tự.")
    .optional(),
  message: z
    .string({
      required_error: "Vui lòng nhập nội dung tin nhắn (ít nhất 5 ký tự).",
      invalid_type_error: "Vui lòng nhập nội dung tin nhắn (ít nhất 5 ký tự).",
    })
    .trim()
    .min(5, "Vui lòng nhập nội dung tin nhắn (ít nhất 5 ký tự).")
    .max(2000, "Nội dung tin nhắn không được vượt quá 2000 ký tự."),
  website: z
    .string()
    .max(0, "Yêu cầu không hợp lệ.")
    .optional(),
});

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const firstIp = forwarded.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function POST(request: Request) {
  try {
    // 1. Simple anti-spam rate limiting per client IP
    const clientIp = getClientIp(request);
    const rateLimit = checkRateLimit("contact", clientIp, 5, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: "Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau ít phút.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(rateLimit.retryAfterSeconds),
          },
        },
      );
    }

    // 2. Parse JSON request body
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Dữ liệu gửi lên không hợp lệ." },
        { status: 400 },
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Dữ liệu gửi lên không hợp lệ." },
        { status: 400 },
      );
    }

    const raw = body as Record<string, unknown>;
    const normalizedPayload = {
      full_name: raw.full_name !== undefined ? raw.full_name : raw.name,
      email: raw.email,
      phone: raw.phone === null ? undefined : raw.phone,
      subject: raw.subject === null ? undefined : raw.subject,
      message: raw.message,
      website: raw.website === null ? undefined : raw.website,
    };

    // 3. Validate input with Zod
    const parsed = contactSchema.safeParse(normalizedPayload);
    if (!parsed.success) {
      const firstError =
        parsed.error.issues[0]?.message || "Dữ liệu gửi lên không hợp lệ.";
      return NextResponse.json(
        {
          error: firstError,
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const {
      full_name,
      email,
      phone = "",
      subject = "",
      message,
    } = parsed.data;

    // 4. Save contact message to Supabase (contact_messages table)
    let savedToDatabase = false;
    try {
      const { error } = await supabaseServer.from("contact_messages").insert([
        {
          full_name,
          email,
          phone: phone || null,
          subject: subject || null,
          message,
          status: "NEW",
        },
      ]);

      if (error) {
        console.warn("Could not save contact message:", error);
      } else {
        savedToDatabase = true;
      }
    } catch (dbErr) {
      console.warn("Supabase database error:", dbErr);
    }

    // 5. Send notification email to Admin via SMTP helper
    const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER;
    let emailSentToAdmin = false;
    let emailSentToCustomer = false;

    if (adminEmail) {
      try {
        const adminHtml = buildContactNotificationEmail({
          name: full_name,
          email,
          phone,
          subject,
          message,
        });

        emailSentToAdmin = await sendEmail({
          to: adminEmail,
          replyTo: email,
          subject: `[Liên hệ mới] Khách hàng ${full_name}${
            subject ? ` - ${subject}` : ""
          }`,
          html: adminHtml,
        });
      } catch (adminErr) {
        console.warn("Failed to send admin notification:", adminErr);
      }
    } else {
      console.warn(
        "ADMIN_EMAIL or SMTP_USER is not configured in environment variables.",
      );
    }

    // 6. Send confirmation email to customer if request was received
    if (savedToDatabase || emailSentToAdmin) {
      try {
        const customerHtml = buildContactAutoReplyEmail({
          name: full_name,
          email,
          phone,
          subject,
          message,
        });

        emailSentToCustomer = await sendEmail({
          to: email,
          subject:
            "[HSRM Resort] Chúng tôi đã nhận được thông tin liên hệ của bạn",
          html: customerHtml,
        });
      } catch (customerErr) {
        console.warn("Failed to send customer auto-reply:", customerErr);
      }
    }

    // 7. Ensure at least database persistence or admin email succeeded
    if (!savedToDatabase && !emailSentToAdmin) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Hiện tại hệ thống chưa thể tiếp nhận tin nhắn. Vui lòng thử lại sau.",
        },
        { status: 503 },
      );
    }

    return NextResponse.json({
      success: true,
      savedToDatabase,
      emailSent: emailSentToAdmin,
      autoReplySent: emailSentToCustomer,
      message:
        "Tin nhắn của bạn đã được tiếp nhận thành công! Chúng tôi sẽ phản hồi lại qua email trong thời gian sớm nhất.",
    });
  } catch (error) {
    console.error("API error at /api/contact:", error);

    return NextResponse.json(
      {
        error: "Đã xảy ra lỗi máy chủ, vui lòng thử lại sau.",
      },
      { status: 500 },
    );
  }
}
