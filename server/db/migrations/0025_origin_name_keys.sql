ALTER TABLE "origin" ADD COLUMN "nameKey" text;--> statement-breakpoint
UPDATE "origin" SET "nameKey" = lower("name");--> statement-breakpoint
UPDATE "origin" SET "nameKey" = 'aland islands' WHERE "code" = 'AX';--> statement-breakpoint
UPDATE "origin" SET "nameKey" = 'saint barthelemy' WHERE "code" = 'BL';--> statement-breakpoint
UPDATE "origin" SET "nameKey" = 'cote d’ivoire' WHERE "code" = 'CI';--> statement-breakpoint
UPDATE "origin" SET "nameKey" = 'curacao' WHERE "code" = 'CW';--> statement-breakpoint
UPDATE "origin" SET "nameKey" = 'guinea bissau' WHERE "code" = 'GW';--> statement-breakpoint
UPDATE "origin" SET "nameKey" = 'reunion' WHERE "code" = 'RE';--> statement-breakpoint
UPDATE "origin" SET "nameKey" = 'sao tome and principe' WHERE "code" = 'ST';--> statement-breakpoint
UPDATE "origin" SET "nameKey" = 'timor leste' WHERE "code" = 'TL';--> statement-breakpoint
UPDATE "origin" SET "nameKey" = 'turkiye' WHERE "code" = 'TR';--> statement-breakpoint
ALTER TABLE "origin" ALTER COLUMN "nameKey" SET NOT NULL;
