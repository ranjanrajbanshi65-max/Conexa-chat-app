const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000";

// ============================================================
// CONTACT REQUEST HELPER
// ============================================================

const contactRequest = async (
  endpoint,
  options = {}
) => {
  const response = await fetch(
    `${API_URL}${endpoint}`,
    {
      credentials: "include",

      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },

      ...options,
    }
  );

  let data;

  try {
    data = await response.json();
  } catch {
    const error = new Error(
      "The server returned an invalid response."
    );

    error.status = response.status;

    throw error;
  }

  if (!response.ok || !data.success) {
    const error = new Error(
      data?.message ||
        "Contact request failed."
    );

    error.status = response.status;
    error.data = data;

    throw error;
  }

  return data;
};

// ============================================================
// GET CONTACTS
// ============================================================

export const getContacts = async ({
  status = "accepted",
} = {}) => {
  const query = new URLSearchParams();

  if (status) {
    query.set("status", status);
  }

  const queryString = query.toString();

  return contactRequest(
    `/api/contacts${
      queryString
        ? `?${queryString}`
        : ""
    }`,
    {
      method: "GET",
    }
  );
};

// ============================================================
// GET CONTACT REQUESTS
// ============================================================

export const getContactRequests =
  async () => {
    return contactRequest(
      "/api/contacts/requests",
      {
        method: "GET",
      }
    );
  };

// ============================================================
// SEARCH USERS
// ============================================================

export const searchUsers = async (
  query
) => {
  const trimmedQuery = String(
    query || ""
  ).trim();

  if (trimmedQuery.length < 2) {
    return {
      success: true,
      count: 0,
      users: [],
    };
  }

  return contactRequest(
    `/api/contacts/search?q=${encodeURIComponent(
      trimmedQuery
    )}`,
    {
      method: "GET",
    }
  );
};

// ============================================================
// SEND CONTACT REQUEST
// ============================================================

export const sendContactRequest =
  async (userId) => {
    if (!userId) {
      throw new Error(
        "User ID is required."
      );
    }

    return contactRequest(
      `/api/contacts/request/${encodeURIComponent(
        userId
      )}`,
      {
        method: "POST",
      }
    );
  };

// ============================================================
// ACCEPT CONTACT REQUEST
// ============================================================

export const acceptContactRequest =
  async (requestId) => {
    if (!requestId) {
      throw new Error(
        "Request ID is required."
      );
    }

    return contactRequest(
      `/api/contacts/request/${encodeURIComponent(
        requestId
      )}/accept`,
      {
        method: "PUT",
      }
    );
  };

// ============================================================
// REJECT CONTACT REQUEST
// ============================================================

export const rejectContactRequest =
  async (requestId) => {
    if (!requestId) {
      throw new Error(
        "Request ID is required."
      );
    }

    return contactRequest(
      `/api/contacts/request/${encodeURIComponent(
        requestId
      )}/reject`,
      {
        method: "PUT",
      }
    );
  };

// ============================================================
// REMOVE CONTACT
// ============================================================

export const removeContact =
  async (contactId) => {
    if (!contactId) {
      throw new Error(
        "Contact ID is required."
      );
    }

    return contactRequest(
      `/api/contacts/${encodeURIComponent(
        contactId
      )}`,
      {
        method: "DELETE",
      }
    );
  };

// ============================================================
// BLOCK USER
// ============================================================

export const blockUser =
  async (userId) => {
    if (!userId) {
      throw new Error(
        "User ID is required."
      );
    }

    return contactRequest(
      `/api/contacts/block/${encodeURIComponent(
        userId
      )}`,
      {
        method: "POST",
      }
    );
  };

// ============================================================
// UNBLOCK USER
// ============================================================

export const unblockUser =
  async (userId) => {
    if (!userId) {
      throw new Error(
        "User ID is required."
      );
    }

    return contactRequest(
      `/api/contacts/block/${encodeURIComponent(
        userId
      )}`,
      {
        method: "DELETE",
      }
    );
  };

// ============================================================
// DEFAULT EXPORT
// ============================================================

export default {
  getContacts,
  getContactRequests,
  searchUsers,
  sendContactRequest,
  acceptContactRequest,
  rejectContactRequest,
  removeContact,
  blockUser,
  unblockUser,
};