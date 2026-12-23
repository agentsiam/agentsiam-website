/**
 * The Email component of the AgentSiam design system, copied byte for byte from
 * `project/components/Email/template.html` in https://claude.ai/artifact/Jq5Sj9VMa5MxnkDJRFC74J.
 *
 * Never edit the markup here. A change is made in the design system, then copied in with the
 * new hash; `npm run test:email` fails when the two differ. It is a string in a module and not a
 * file read at run time, so no function has to trace the project to find it.
 */

export const EMAIL_TEMPLATE_SHA256 =
  "362aca910f993c6defad9de447b000cf0aab592f6a2886ce3c2ed7ddfc340958";

export const EMAIL_TEMPLATE = `<!doctype html>
<html lang="{{lang}}" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light">
<title>{{subject}}</title>
<!--[if mso]><style>table,td,h1,p,a,span{font-family:Arial,sans-serif !important}</style><![endif]-->
<style>
/* Apple Mail loads these. Gmail and Outlook ignore them and use the next font in the list. */
@font-face{font-family:Poppins;font-weight:400;src:url({{font_url}}/poppins-latin-400.woff2) format("woff2")}
@font-face{font-family:Poppins;font-weight:600;src:url({{font_url}}/poppins-latin-600.woff2) format("woff2")}
@font-face{font-family:Poppins;font-weight:700;src:url({{font_url}}/poppins-latin-700.woff2) format("woff2")}
</style>
<style>
:root{color-scheme:light only;supported-color-schemes:light}
/* Extra room on a wide screen only. The phone layout is the inline one, so it holds where this block is stripped. */
@media (min-width:600px){.e-page{padding:32px 16px !important}.e-pad{padding-left:40px !important;padding-right:40px !important}.e-body{padding-bottom:28px !important}.e-h{font-size:{{h_size_wide}} !important;line-height:{{h_line_wide}} !important}}
</style>
</head>
<body style="margin:0;padding:0;background-color:{{ground}};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:{{ground}}">{{preheader}}</div>
<!-- email:start -->
<table role="presentation" lang="{{lang}}" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="{{ground}}" style="width:100%;background-color:{{ground}}">
<tr><td class="e-page" align="center" style="padding:12px 8px 24px">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;margin:0 auto;border-collapse:separate;font-family:{{font}}">
<tr><td align="center" bgcolor="{{hero_colour}}" style="background-color:{{hero_colour}};border-radius:28px 28px 0 0;padding:0;font-size:0;line-height:0">
<a href="{{site_url}}" style="display:block;text-decoration:none;color:#31210a"><img src="{{hero_url}}" width="600" alt="AgentSiam" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:28px 28px 0 0;color:#31210a;font-family:{{font}};font-size:22px;line-height:64px;font-weight:700"></a>
</td></tr>
<tr><td class="e-pad e-body" bgcolor="#ffffff" style="background-color:#ffffff;border-radius:0 0 28px 28px;padding:4px 24px 16px">
<!-- block:eyebrow --><p style="margin:0 0 8px;font-size:13px;line-height:20px;color:#6e6253">{{eyebrow}}</p><!-- /block:eyebrow -->
<h1 class="e-h" style="margin:0 0 26px;font-size:{{h_size}};line-height:{{h_line}};font-weight:700;letter-spacing:{{h_track}};color:#31210a">{{heading_start}}<span style="background-color:#fef76a;color:#31210a;border-radius:8px;padding:{{mark_pad}};white-space:{{mark_wrap}};-webkit-box-decoration-break:clone;box-decoration-break:clone">{{heading_marked}}</span></h1>
{{body}}
</td></tr>
<tr><td height="8" style="height:8px;font-size:0;line-height:8px">&nbsp;</td></tr>
<tr><td class="e-pad" bgcolor="#4a3a26" style="background-color:#4a3a26;border-radius:28px;padding:22px 24px;font-size:14px;line-height:23px;color:#ffffff">
<strong style="font-weight:600;color:#fef76a">AgentSiam Co., Ltd.</strong><br>Chang Khlan, Chiang Mai, Thailand<br><a href="mailto:hi@agentsiam.com" style="color:#ffffff;text-decoration:underline;text-decoration-color:#fef76a">hi@agentsiam.com</a>
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
<!-- email:end -->
</body>
</html>
<!-- BLOCKS. Copy the ones a message needs into {{body}}, in reading order. Everything below this line is never sent. -->
<!-- block:paragraph --><p style="margin:0 0 18px;font-size:16px;line-height:{{line}};color:#4a3a26">{{text}}</p><!-- /block:paragraph -->
<!-- block:row --><tr><td valign="top" style="padding:12px 12px 12px 0;border-top:1px solid #e4e4ee;font-size:14px;line-height:22px;color:#6e6253">{{label}}</td><td align="right" valign="top" style="padding:12px 0;border-top:1px solid #e4e4ee;font-size:15px;line-height:22px;font-weight:600;color:#31210a">{{value}}</td></tr><!-- /block:row -->
<!-- block:details --><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0 0 22px;border-bottom:1px solid #e4e4ee;font-family:{{font}}">{{rows}}</table><!-- /block:details -->
<!-- block:item --><tr><td style="padding:14px 0;border-top:1px solid #e4e4ee"><a href="{{url}}" style="display:block;font-size:16px;line-height:24px;font-weight:600;color:#31210a;text-decoration:underline;text-decoration-color:#00b4b1">{{title}}</a><span style="display:block;margin-top:2px;font-size:14px;line-height:21px;color:#6e6253">{{note}}</span></td></tr><!-- /block:item -->
<!-- block:list --><h2 style="margin:8px 0 10px;font-size:17px;line-height:24px;font-weight:700;color:#31210a">{{title}}</h2><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0 0 22px;border-bottom:1px solid #e4e4ee;font-family:{{font}}">{{items}}</table><!-- /block:list -->
<!-- block:button --><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 24px;border-collapse:separate;font-family:{{font}}"><tr><td align="center" bgcolor="#4a3a26" style="background-color:#4a3a26;border-radius:999px;mso-padding-alt:14px 26px"><a href="{{url}}" style="display:inline-block;padding:14px 26px;font-size:16px;line-height:22px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px">{{label}}</a></td></tr></table><!-- /block:button -->
`;
