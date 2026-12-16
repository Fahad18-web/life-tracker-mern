const pushService = require('../services/pushService');
const quickLogService = require('../services/quickLogService');
const AppError = require('../utils/AppError');
const { success } = require('../utils/apiResponse');

const getVapidPublic = async (req, res, next) => {
  try {
    return success(res, { publicKey: pushService.getPublicKey() });
  } catch (err) {
    next(err);
  }
};

const subscribe = async (req, res, next) => {
  try {
    const result = await pushService.saveSubscription(
      req.user._id,
      req.body
    );
    return success(res, result);
  } catch (err) {
    next(err);
  }
};

const unsubscribe = async (req, res, next) => {
  try {
    const result = await pushService.removeSubscription(req.user._id);
    return success(res, result);
  } catch (err) {
    next(err);
  }
};

const sendTest = async (req, res, next) => {
  try {
    const result = await pushService.sendToUser(req.user._id, {
      title: 'LifeTracker',
      body: 'Push is working. You will get log reminders here.',
      url: '/log'
    });
    if (!result.sent) {
      return res.status(400).json({
        success: false,
        message: result.reason || 'Push not sent',
        ...result
      });
    }
    return success(res, { message: 'Test notification sent', ...result });
  } catch (err) {
    next(err);
  }
};

// Called by the service worker when a notification button is tapped. There is
// no login here: the signed token in the body is the credential.
const quickLog = async (req, res, next) => {
  try {
    const token = req.body?.token;
    if (typeof token !== 'string' || !token) {
      throw new AppError('A quick-log token is required.', 400);
    }

    const result = await quickLogService.redeem(token);
    return success(res, result);
  } catch (err) {
    next(err);
  }
};

module.exports = { getVapidPublic, subscribe, unsubscribe, sendTest, quickLog };