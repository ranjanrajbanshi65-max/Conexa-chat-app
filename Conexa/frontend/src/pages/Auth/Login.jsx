import {
  useState,
} from "react";

import {
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";

import { useAuth } from "../../context/AuthContext";

import "./Auth.css";

// ============================================================
// LOGIN PAGE
// ============================================================

const Login = () => {
  const navigate =
    useNavigate();

  const location =
    useLocation();

  const {
    login,
  } = useAuth();

  const [formData, setFormData] =
    useState({
      email: "",
      password: "",
    });

  const [showPassword, setShowPassword] =
    useState(false);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  // ==========================================================
  // INPUT CHANGE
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
  // SUBMIT
  // ==========================================================

  const handleSubmit =
    async (event) => {
      event.preventDefault();

      setError("");

      const email =
        formData.email.trim();

      const password =
        formData.password;

      if (!email) {
        setError(
          "Please enter your email address."
        );
        return;
      }

      if (!password) {
        setError(
          "Please enter your password."
        );
        return;
      }

      setLoading(true);

      try {
        await login({
          email,
          password,
        });

        const destination =
          location.state?.from ||
          "/dashboard";

        navigate(
          destination,
          {
            replace: true,
          }
        );
      } catch (error) {
        console.error(
          "Conexa login error:",
          error
        );

        if (
          error.status === 401
        ) {
          setError(
            "Invalid email or password."
          );
        } else if (
          error.status === 403
        ) {
          setError(
            error.message ||
              "Your account is not allowed to access Conexa."
          );
        } else if (
          error.status === 423
        ) {
          setError(
            error.message ||
              "Your account is temporarily locked."
          );
        } else if (
          error instanceof TypeError
        ) {
          setError(
            "Cannot connect to Conexa server. Make sure the backend is running on port 5000."
          );
        } else {
          setError(
            error.message ||
              "Login failed. Please try again."
          );
        }
      } finally {
        setLoading(false);
      }
    };

  return (
    <div className="auth-page">
      <div className="auth-card">

        <div className="auth-brand">
          <div className="auth-logo">
            C
          </div>

          <div>
            <h1>
              Conexa
            </h1>

            <p>
              Connect. Collaborate. Communicate.
            </p>
          </div>
        </div>

        <div className="auth-heading">
          <h2>
            Welcome back
          </h2>

          <p>
            Sign in to your Conexa account.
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
                autoComplete="current-password"
                placeholder="Enter your password"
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

          <button
            className="auth-submit"
            type="submit"
            disabled={loading}
          >
            {loading
              ? "Signing in..."
              : "Sign in"}
          </button>
        </form>

        <div className="auth-footer">
          <p>
            Don't have an account?{" "}
            <Link to="/register">
              Create one
            </Link>
          </p>
        </div>

      </div>
    </div>
  );
};

export default Login;