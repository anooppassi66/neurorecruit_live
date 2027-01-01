/*
  Warnings:

  - You are about to drop the column `github` on the `community_profiles` table. All the data in the column will be lost.
  - You are about to drop the column `linkedin` on the `community_profiles` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "community_profiles" DROP COLUMN "github",
DROP COLUMN "linkedin";
