import {
  useState,
} from "react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import { useAuth } from "../../context/AuthContext";

import "./Auth.css";

// ============================================================
// REGISTER PAGE
// ============================================================

const Register = () => {
  const navigate =
    useNavigate();

  const {
    register,
  } = useAuth();

  const [formData, setFormData] =
    useState({
      name: "",
      username: "",
      email: "",
      password: "",
      confirmPassword: "",
    });

  const [showPassword, setShowPassword] =
    useState(false);

  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  // ==========================================================
  // CHANGE
  // ==========================================================

  const handleChange = (event) => {
    const {
      name,
      value,
    } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
  };

  // ==========================================================
  // REGISTER
  // ==========================================================

  const handleSubmit =
    async (event) => {
      event.preventDefault();

      setError("");

      const name =
        formData.name.trim();

      const username =
        formData.username
          .trim()
          .toLowerCase();

      const email =
        formData.email
          .trim()
          .toLowerCase();

      const password =
        formData.password;

      const confirmPassword =
        formData.confirmPassword;

      if (!name) {
        setError(
          "Please enter your name."
        );
        return;
      }

      if (!username) {
        setError(
          "Please choose a username."
        );
        return;
      }

      if (!email) {
        setError(
          "Please enter your email."
        );
        return;
      }

      if (password.length < 6) {
        setError(
          "Password must contain at least 6 characters."
        );
        return;
      }

      if (
        password !==
        confirmPassword
      ) {
        setError(
          "Passwords do not match."
        );
        return;
      }

      setLoading(true);

      try {
        await register({
          name,
          username,
          email,
          password,
        });

        navigate(
          "/dashboard",
          {
            replace: true,
          }
        );
      } catch (error) {
        console.error(
          "Conexa registration error:",
          error
        );

        if (
          error.data?.errors
        ) {
          const errors =
            error.data.errors;

          const firstError =
            Object.values(
              errors
            )[0];

          setError(
            firstError ||
              error.message
          );
        } else {
          setError(
            error.message ||
              "Registration failed. Please try again."
          );
        }
      } finally {
        setLoading(false);
      }
    };

  return (
    <div className="auth-page">
      <div className="auth-card auth-card-wide">

        <div className="auth-brand">
          <div className="auth-logo">
            C
          </div>

          <div>
            <h1>
              Conexa
            </h1>

            <p>
              Your connected workspace.
            </p>
          </div>
        </div>

        <div className="auth-heading">
          <h2>
            Create your account
          </h2>

          <p>
            Join Conexa and start connecting.
          </p>
        </div>

        {error && (
          <div
            className="auth-error"
            role="alert"
          >
            {error}
          </div>
        )}

        <form
          className="auth-form"
          onSubmit={handleSubmit}
        >
          <div className="auth-field">
            <label htmlFor="name">
              Full name
            </label>

            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Your name"
              value={
                formData.name
              }
              onChange={
                handleChange
              }
              disabled={loading}
            />
          </div>

          <div className="auth-field">
            <label htmlFor="username">
              Username
            </label>

            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              placeholder="your_username"
              value={
                formData.username
              }
              onChange={
                handleChange
              }
              disabled={loading}
            />

            <small>
              Letters, numbers and underscores only.
            </small>
          </div>

          <div className="auth-field">
            <label htmlFor="email">
              Email
            </label>

            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={
                formData.email
              }
              onChange={
                handleChange
              }
              disabled={loading}
            />
          </div>

          <div className="auth-field">
            <label htmlFor="password">
              Password
            </label>

            <div className="auth-password">
              <input
                id="password"
                name="password"
                type={
                  showPassword
                    ? "text"
                    : "password"
                }
                autoComplete="new-password"
                placeholder="At least 6 characters"
                value={
                  formData.password
                }
                onChange={
                  handleChange
                }
                disabled={loading}
              />

              <button
                type="button"
                className="auth-password-toggle"
                onClick={() =>
                  setShowPassword(
                    (value) =>
                      !value
                  )
                }
                disabled={loading}
              >
                {showPassword
                  ? "Hide"
                  : "Show"}
              </button>
            </div>
          </div>

          <div className="auth-field">
            <label htmlFor="confirmPassword">
              Confirm password
            </label>

            <div className="auth-password">
              <input
                id="confirmPassword"
                name="confirmPassword"
                type={
                  showConfirmPassword
                    ? "text"
                    : "password"
                }
                autoComplete="new-password"
                placeholder="Repeat your password"
                value={
                  formData.confirmPassword
                }
                onChange={
                  handleChange
                }
                disabled={loading}
              />

              <button
                type="button"
                className="auth-password-toggle"
                onClick={() =>
                  setShowConfirmPassword(
                    (value) =>
                      !value
                  )
                }
                disabled={loading}
              >
                {showConfirmPassword
                  ? "Hide"
                  : "Show"}
              </button>
            </div>
          </div>

          <button
            className="auth-submit"
            type="submit"
            disabled={loading}
          >
            {loading
              ? "Creating account..."
              : "Create account"}
          </button>
        </form>

        <div className="auth-footer">
          <p>
            Already have an account?{" "}
            <Link to="/login">
              Sign in
            </Link>
          </p>
        </div>

      </div>
    </div>
  );
};

export default Register;