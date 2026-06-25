"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const logger_1 = require("../lib/logger");
const rsvpQueue_1 = require("../queue/rsvpQueue");
const validation_1 = require("../lib/validation");
const validateGuest_1 = require("../lib/validateGuest");
const router = (0, express_1.Router)();
// POST /api/rsvp - accepts flat body from frontend: invite_token, guest_id, attending_wedding, attending_braai, dietary_requirements
router.post("/", async (req, res) => {
    const { invite_token, guest_id, attending_wedding, attending_braai, dietary_requirements } = req.body;
    if (!(0, validation_1.isValidToken)(invite_token)) {
        logger_1.logger.warn("RSVP rejected: invalid invite_token");
        return res.status(400).json({ message: "Valid invite_token is required" });
    }
    if (typeof guest_id !== "string" || !guest_id.trim() || guest_id.length > 50) {
        logger_1.logger.warn("RSVP rejected: invalid guest_id");
        return res.status(400).json({ message: "Valid guest_id is required" });
    }
    const guest = await (0, validateGuest_1.getGuestForInvite)(invite_token, guest_id.trim());
    if (!guest) {
        logger_1.logger.warn("RSVP rejected: guest not in invite", { invite_token, guest_id });
        return res.status(403).json({ message: "Guest not found for this invitation" });
    }
    const { invited_wedding, invited_braai } = (0, validateGuest_1.readGuestInviteFlags)(guest);
    const weddingAnswer = attending_wedding === true || attending_wedding === false ? attending_wedding : undefined;
    const braaiAnswer = attending_braai === true || attending_braai === false ? attending_braai : undefined;
    if (weddingAnswer !== undefined && !invited_wedding) {
        logger_1.logger.warn("RSVP rejected: guest not invited to wedding", { invite_token, guest_id });
        return res.status(400).json({ message: "This guest is not invited to the wedding" });
    }
    if (braaiAnswer !== undefined && !invited_braai) {
        logger_1.logger.warn("RSVP rejected: guest not invited to braai", { invite_token, guest_id });
        return res.status(400).json({ message: "This guest is not invited to the braai" });
    }
    const dietary = (0, validation_1.sanitizeString)(dietary_requirements, validation_1.LIMITS.dietary_requirements);
    logger_1.logger.info("RSVP received", {
        invite_token,
        guest_id,
        attending_wedding: weddingAnswer,
        attending_braai: braaiAnswer,
    });
    try {
        const submission = {
            invite_token,
            responses: [{
                    invite_token,
                    guest_id: guest_id.trim(),
                    attending_wedding: invited_wedding ? weddingAnswer : undefined,
                    attending_braai: invited_braai ? braaiAnswer : undefined,
                    dietary_requirements: dietary ?? "",
                }],
        };
        await (0, rsvpQueue_1.saveRSVPToJSON)(submission);
        logger_1.logger.debug("RSVP saved", { invite_token, guest_id });
        res.json({ message: "RSVP saved successfully" });
    }
    catch (err) {
        logger_1.logger.error("Failed to save RSVP", err, { invite_token, guest_id });
        res.status(500).json({ message: "Failed to save RSVP" });
    }
});
exports.default = router;
