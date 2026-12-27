// ============================================================
// CONEXA - DASHBOARD CONTROLLER
// ============================================================

const mongoose = require("mongoose");

// ============================================================
// HELPERS
// ============================================================

const isModelAvailable = (modelName) => {
  try {
    return mongoose.modelNames().includes(modelName);
  } catch (error) {
    return false;
  }
};

const getModel = (modelName) => {
  if (!isModelAvailable(modelName)) {
    return null;
  }

  try {
    return mongoose.model(modelName);
  } catch (error) {
    return null;
  }
};

const safeCount = async (Model, query = {}) => {
  if (!Model) {
    return 0;
  }

  try {
    return await Model.countDocuments(query);
  } catch (error) {
    console.error(
      `Dashboard count error for ${Model.modelName}:`,
      error.message
    );

    return 0;
  }
};

const safeFind = async (
  Model,
  query = {},
  projection = null,
  options = {}
) => {
  if (!Model) {
    return [];
  }

  try {
    let dbQuery = Model.find(query);

    if (projection) {
      dbQuery = dbQuery.select(projection);
    }

    if (options.sort) {
      dbQuery = dbQuery.sort(options.sort);
    }

    if (options.limit) {
      dbQuery = dbQuery.limit(options.limit);
    }

    if (options.populate) {
      for (const populateItem of options.populate) {
        dbQuery = dbQuery.populate(populateItem);
      }
    }

    return await dbQuery.lean();
  } catch (error) {
    console.error(
      `Dashboard find error for ${Model.modelName}:`,
      error.message
    );

    return [];
  }
};

const normalizeId = (value) => {
  if (!value) {
    return null;
  }

  if (typeof value === "string") {
    return value;
  }

  if (value._id) {
    return value._id.toString();
  }

  return value.toString();
};

const getUserId = (req) => {
  if (req.userId) {
    return normalizeId(req.userId);
  }

  if (req.user?._id) {
    return normalizeId(req.user._id);
  }

  if (req.user?.id) {
    return normalizeId(req.user.id);
  }

  return null;
};

const safeDate = (value) => {
  if (!value) {
    return null;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date;
};

// ============================================================
// GET DASHBOARD
// ============================================================

const getDashboard = async (req, res) => {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    // --------------------------------------------------------
    // MODELS
    // --------------------------------------------------------

    const User = getModel("User");
    const Contact = getModel("Contact");
    const Conversation = getModel("Conversation");
    const Message = getModel("Message");
    const Group = getModel("Group");
    const Call = getModel("Call");
    const Notification = getModel("Notification");

    // --------------------------------------------------------
    // USER
    // --------------------------------------------------------

    let currentUser = req.user || null;

    if (!currentUser && User) {
      try {
        currentUser = await User.findById(userId)
          .select(
            "name username email avatar bio online lastSeen createdAt"
          )
          .lean();
      } catch (error) {
        console.error(
          "Dashboard current user error:",
          error.message
        );
      }
    }

    // --------------------------------------------------------
    // CONTACTS
    // --------------------------------------------------------

    let totalContacts = 0;
    let onlineContacts = 0;

    if (Contact) {
      totalContacts = await safeCount(Contact, {
        $or: [
          {
            user: userId,
            status: "accepted",
          },
          {
            contact: userId,
            status: "accepted",
          },
        ],
      });

      const contactRecords = await safeFind(
        Contact,
        {
          $or: [
            {
              user: userId,
              status: "accepted",
            },
            {
              contact: userId,
              status: "accepted",
            },
          ],
        },
        "user contact"
      );

      if (User && contactRecords.length > 0) {
        const contactIds = contactRecords
          .map((record) => {
            const recordUser = normalizeId(record.user);
            const recordContact = normalizeId(record.contact);

            return recordUser === userId
              ? recordContact
              : recordUser;
          })
          .filter(Boolean);

        if (contactIds.length > 0) {
          onlineContacts = await safeCount(User, {
            _id: {
              $in: contactIds,
            },
            online: true,
          });
        }
      }
    }

    // --------------------------------------------------------
    // CONVERSATIONS
    // --------------------------------------------------------

    let totalConversations = 0;
    let recentConversations = [];

    if (Conversation) {
      totalConversations = await safeCount(Conversation, {
        participants: userId,
      });

      recentConversations = await safeFind(
        Conversation,
        {
          participants: userId,
        },
        null,
        {
          sort: {
            updatedAt: -1,
          },
          limit: 6,
          populate: [
            {
              path: "participants",
              select:
                "name username email avatar online lastSeen",
            },
            {
              path: "lastMessage",
              select:
                "content type sender createdAt readBy",
            },
          ],
        }
      );
    }

    // --------------------------------------------------------
    // MESSAGES
    // --------------------------------------------------------

    let totalMessages = 0;

    if (Message) {
      totalMessages = await safeCount(Message, {
        sender: userId,
      });
    }

    // --------------------------------------------------------
    // GROUPS
    // --------------------------------------------------------

    let totalGroups = 0;

    if (Group) {
      totalGroups = await safeCount(Group, {
        $or: [
          {
            owner: userId,
          },
          {
            createdBy: userId,
          },
          {
            members: userId,
          },
        ],
      });
    }

    // --------------------------------------------------------
    // CALLS
    // --------------------------------------------------------

    let totalCalls = 0;

    if (Call) {
      totalCalls = await safeCount(Call, {
        $or: [
          {
            caller: userId,
          },
          {
            receiver: userId,
          },
          {
            participants: userId,
          },
          {
            user: userId,
          },
        ],
      });
    }

    // --------------------------------------------------------
    // NOTIFICATIONS
    // --------------------------------------------------------

    let unreadNotifications = 0;

    if (Notification) {
      unreadNotifications = await safeCount(Notification, {
        $or: [
          {
            user: userId,
            read: false,
          },
          {
            recipient: userId,
            read: false,
          },
        ],
      });
    }

    // --------------------------------------------------------
    // RECENT ACTIVITY
    // --------------------------------------------------------

    const recentActivity = [];

    if (Message) {
      const recentMessages = await safeFind(
        Message,
        {
          sender: userId,
        },
        "content type createdAt conversation",
        {
          sort: {
            createdAt: -1,
          },
          limit: 5,
        }
      );

      recentMessages.forEach((message) => {
        recentActivity.push({
          id: normalizeId(message._id),
          type: "message",
          title: "Message sent",
          description:
            message.content ||
            "You sent an attachment.",
          date: message.createdAt,
        });
      });
    }

    if (Call) {
      const recentCalls = await safeFind(
        Call,
        {
          $or: [
            {
              caller: userId,
            },
            {
              receiver: userId,
            },
            {
              participants: userId,
            },
            {
              user: userId,
            },
          ],
        },
        "status type direction createdAt",
        {
          sort: {
            createdAt: -1,
          },
          limit: 5,
        }
      );

      recentCalls.forEach((call) => {
        recentActivity.push({
          id: normalizeId(call._id),
          type: "call",
          title: "Call activity",
          description:
            call.type ||
            call.status ||
            "Call activity",
          date: call.createdAt,
        });
      });
    }

    recentActivity.sort((a, b) => {
      const dateA = safeDate(a.date);
      const dateB = safeDate(b.date);

      if (!dateA) return 1;
      if (!dateB) return -1;

      return dateB.getTime() - dateA.getTime();
    });

    const limitedActivity = recentActivity.slice(0, 8);

    // --------------------------------------------------------
    // RESPONSE
    // --------------------------------------------------------

    return res.status(200).json({
      success: true,

      data: {
        user: currentUser
          ? {
              id: normalizeId(currentUser._id),
              name:
                currentUser.name ||
                currentUser.username ||
                "User",
              username:
                currentUser.username || "",
              email:
                currentUser.email || "",
              avatar:
                currentUser.avatar || "",
              bio:
                currentUser.bio || "",
              online:
                Boolean(currentUser.online),
              lastSeen:
                currentUser.lastSeen || null,
            }
          : {
              id: userId,
              name: "User",
              username: "",
              email: "",
              avatar: "",
              bio: "",
              online: false,
              lastSeen: null,
            },

        stats: {
          totalUsers: await safeCount(User),
          totalContacts,
          totalConversations,
          totalMessages,
          totalGroups,
          totalCalls,
          unreadNotifications,
          onlineContacts,
        },

        recentConversations,

        recentActivity: limitedActivity,

        generatedAt: new Date(),
      },
    });
  } catch (error) {
    console.error(
      "Dashboard controller error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Unable to load dashboard data.",
      error:
        process.env.NODE_ENV === "development"
          ? error.message
          : undefined,
    });
  }
};

module.exports = {
  getDashboard,
};