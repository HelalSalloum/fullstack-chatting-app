import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest";

export const generateTokenMock = vi.fn();
vi.mock("../src/lib/utils.js", () => ({
  generateToken: (...args) => generateTokenMock(...args),
}));

const genSalt = vi.fn().mockResolvedValue("salt");
const hash = vi.fn().mockResolvedValue("hashed:123456");
const compare = vi.fn();
vi.mock("bcryptjs", () => ({
  default: { genSalt, hash, compare },
}));

const cloudinaryUploadMock = vi.fn().mockResolvedValue({
  secure_url: "https://cdn.example.com/pic.jpg",
});
vi.mock("../src/lib/cloudinary.js", () => ({
  default: { uploader: { upload: cloudinaryUploadMock } },
}));

const saveMock = vi.fn();
class UserMockClass {
  constructor(doc) {
    Object.assign(this, doc);
    this._id = this._id || "mocked-user-id";
    this.profilePic = this.profilePic ?? "";
    this.save = saveMock;
  }
  static findOne = vi.fn();
  static findByIdAndUpdate = vi.fn();
}
vi.mock("../src/models/user.model.js", () => ({
  default: UserMockClass,
}));

function mockRes() {
  const res = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  res.cookie = vi.fn().mockReturnValue(res);
  return res;
}

let signup, login, logout;

beforeAll(async () => {
  const mod = await import("../src/controllers/auth.controller.js");
  signup = mod.signup;
  login = mod.login;
  logout = mod.logout;
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Auth Controller", () => {
  describe("signup", () => {
    it("should return 400 if any field is missing", async () => {
      const req = {
        body: { fullName: undefined, email: "a@b.com", password: "123456" },
      };
      const res = mockRes();

      await signup(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: "All fields are required.",
      });
    });

    it("should return 400 if password length < 6", async () => {
      const req = {
        body: { fullName: "Ali", email: "a@b.com", password: "123" },
      };
      const res = mockRes();

      await signup(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: "Password must be at least 6 characters.",
      });
    });

    it("should return 400 if email already exists", async () => {
      const req = {
        body: { fullName: "Ali", email: "a@b.com", password: "123456" },
      };
      const res = mockRes();

      UserMockClass.findOne.mockResolvedValue({ _id: "u1" });

      await signup(req, res);

      expect(UserMockClass.findOne).toHaveBeenCalledWith({ email: "a@b.com" });
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: "Email already exists.",
      });
    });

    it("should create user, set token cookie, and return 201", async () => {
      const req = {
        body: { fullName: "Ali", email: "a@b.com", password: "123456" },
      };
      const res = mockRes();

      UserMockClass.findOne.mockResolvedValue(null);
      saveMock.mockResolvedValue(undefined);

      await signup(req, res);

      expect(genSalt).toHaveBeenCalledWith(10);
      expect(hash).toHaveBeenCalledWith("123456", "salt");
      expect(saveMock).toHaveBeenCalled();

      expect(generateTokenMock).toHaveBeenCalledWith("mocked-user-id", res);

      expect(res.status).toHaveBeenCalledWith(201);
      const jsonArg = res.json.mock.calls[0][0];
      expect(jsonArg).toMatchObject({
        _id: "mocked-user-id",
        fullName: "Ali",
        email: "a@b.com",
        profilePic: "",
      });
    });
  });

  describe("login", () => {
    it("should return 400 if email not found", async () => {
      const req = { body: { email: "a@b.com", password: "123456" } };
      const res = mockRes();

      UserMockClass.findOne.mockResolvedValue(null);

      await login(req, res);

      expect(UserMockClass.findOne).toHaveBeenCalledWith({ email: "a@b.com" });
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: "Invalid credentials.",
      });
    });

    it("should return 400 if password incorrect", async () => {
      const req = { body: { email: "a@b.com", password: "wrong" } };
      const res = mockRes();

      UserMockClass.findOne.mockResolvedValue({
        _id: "u1",
        fullName: "Ali",
        email: "a@b.com",
        password: "hashed:123456",
        profilePic: "",
      });
      compare.mockResolvedValue(false);

      await login(req, res);

      expect(compare).toHaveBeenCalledWith("wrong", "hashed:123456");
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: "Invalid credentials.",
      });
    });

    it("should set token cookie and return 200 on success", async () => {
      const req = { body: { email: "a@b.com", password: "123456" } };
      const res = mockRes();

      UserMockClass.findOne.mockResolvedValue({
        _id: "u1",
        fullName: "Ali",
        email: "a@b.com",
        password: "hashed:123456",
        profilePic: "pic.png",
      });
      compare.mockResolvedValue(true);

      await login(req, res);

      expect(generateTokenMock).toHaveBeenCalledWith("u1", res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        _id: "u1",
        fullName: "Ali",
        email: "a@b.com",
        profilePic: "pic.png",
      });
    });
  });

  describe("logout", () => {
    it("should clear jwt cookie and return 200", async () => {
      const req = {};
      const res = mockRes();

      await logout(req, res);

      expect(res.cookie).toHaveBeenCalledWith("jwt", "", { maxAge: 0 });
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: "Logged out successfully",
      });
    });
  });
});
