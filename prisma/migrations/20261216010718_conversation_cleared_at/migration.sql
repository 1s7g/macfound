-- AlterTable
ALTER TABLE "Conversation" ADD COLUMN     "initiatorClearedAt" TIMESTAMP(3),
ADD COLUMN     "postAuthorClearedAt" TIMESTAMP(3);
