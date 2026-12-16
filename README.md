# JomSchool_New
## WhatsApp OTP

Parent registration uses an AWS Cognito custom challenge and a SendZen WhatsApp authentication template. The implementation adapts the WhatsApp-only flow from the [Sprouto reference](https://github.com/Sprouto-InfoSolutions/AWS-Cognito-WhatsApp-OTP-Authentication).

1. In SendZen, connect your WhatsApp Business sender and get an approved authentication template with a copy-code button.
2. Deploy `whatsapp-otp/template.yaml` with AWS SAM in your AWS account. Set `AllowedOrigin` to the exact JK-Campus website origin. Set `SendZenApiKey`, `WhatsAppFrom`, `WhatsAppTemplate`, and `WhatsAppLanguage` in the AWS deployment. Keep the API key out of source control and frontend configuration.
3. Set `whatsappApiUrl` in `assets/campus-whatsapp.js` to the public `VerificationApiUrl` stack output and redeploy the website.
4. In parent registration, use a mobile number you control. Select **Get code via WhatsApp**, enter the received code, and check that registration advances to wallet activation.

The Cognito challenge expires after five minutes or five failed answers. The service allows one delivery per minute and up to five per UTC day per number. SendZen and WhatsApp charges depend on your account and template. When the endpoint is unset, registration stops at the verification step.

The existing wallet, profile and sample ID storage remain browser-local demo features. This deployment verifies phone possession for the registration step and does not turn the static website into a production account or identity system.
