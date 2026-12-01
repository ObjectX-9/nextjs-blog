import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { getDb } from "@/lib/mongodb";
import { verifyAdmin } from "@/utils/auth";
import { ObjectId } from "mongodb";
import { IFriend } from "@/app/model/friend";

// Create a new friend
export async function POST(request: Request) {
  try {
    const data = await request.json();
    const db = await getDb();

    const friend = {
      ...data,
      isApproved: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await db.collection<IFriend>("friends").insertOne(friend);

    if (result.acknowledged) {
      return NextResponse.json({
        success: true,
        friend: { ...friend, _id: String(result.insertedId) },
      });
    }

    throw new Error("Failed to insert friend");
  } catch (error) {
    console.error("Error creating friend:", error);
    return NextResponse.json(
      { error: "Failed to create friend" },
      { status: 500 }
    );
  }
}

// Get all friends
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const isApproved = searchParams.get("approved");
    const cards = isApproved === "true" && searchParams.get("view") === "cards";
    const adminList = searchParams.get("view") === "admin-list";
    if (adminList && !await verifyAdmin()) {
      return NextResponse.json({ error: "需要管理员权限" }, { status: 401 });
    }

    const db = await getDb();
    let query = {};

    if (isApproved !== null) {
      query = { isApproved: isApproved === "true" };
    }

    const collection = db.collection<IFriend>("friends");
    if (adminList) {
      const page = Number(searchParams.get("page") ?? 1);
      const limit = Number(searchParams.get("limit") ?? 20);
      const skip = (page - 1) * limit;
      if (!Number.isSafeInteger(page) || !Number.isSafeInteger(limit) || !Number.isSafeInteger(skip)
        || page < 1 || limit < 1 || limit > 100) {
        return NextResponse.json({ error: "分页参数无效" }, { status: 400 });
      }

      const [friends, total] = await Promise.all([
        collection.find(query, {
          projection: { avatar: 1, name: 1, title: 1, description: 1, link: 1, position: 1, location: 1, isApproved: 1 },
        }).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).toArray(),
        isApproved === null ? collection.countDocuments({}, { hint: '_id_' }) : collection.countDocuments(query),
      ]);
      return NextResponse.json({
        success: true,
        friends: friends.map(friend => ({ ...friend, _id: String(friend._id) })),
        total,
      });
    }

    const friends = await collection
      .find(query, cards ? {
        projection: { avatar: 1, name: 1, title: 1, description: 1, link: 1, location: 1, isApproved: 1 },
      } : undefined)
      .sort(cards ? [["createdAt", -1], ["_id", -1]] : [["createdAt", -1]])
      .toArray();

    // 确保每个文档的 _id 字段是字符串形式
    const friendsWithStringId = friends.map((friend) => ({
      ...friend,
      _id: String(friend._id),
    }));

    const data = { success: true, friends: friendsWithStringId };
    if (!cards) return NextResponse.json(data);

    const body = JSON.stringify(data);
    const etag = `"${createHash("sha256").update(body).digest("hex")}"`;
    const headers = { ETag: etag, "Cache-Control": "private, no-cache" };
    const validators = request.headers.get("if-none-match")?.split(",");
    if (validators?.some((value) => {
      const tag = value.trim().replace(/^W\//, "");
      return tag === "*" || tag === etag;
    })) {
      return new NextResponse(null, { status: 304, headers });
    }

    return new NextResponse(body, {
      headers: { ...headers, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error fetching friends:", error);
    return NextResponse.json(
      { error: "Failed to fetch friends" },
      { status: 500 }
    );
  }
}

// Update a friend
export async function PUT(request: Request) {
  try {
    const data = await request.json();
    const { _id, ...updateData } = data;

    const db = await getDb();
    const updatedFriend = await db.collection<IFriend>("friends").findOneAndUpdate(
      { _id: new ObjectId(_id) as any },
      {
        $set: {
          ...updateData,
          updatedAt: new Date(),
        },
      },
      { returnDocument: 'after', includeResultMetadata: false },
    );

    if (!updatedFriend) {
      return NextResponse.json({ error: "Friend not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      friend: {
        ...updatedFriend,
        _id: String(updatedFriend._id),
      },
    });
  } catch (error) {
    console.error("Error updating friend:", error);
    return NextResponse.json(
      { error: "Failed to update friend" },
      { status: 500 }
    );
  }
}

// Delete a friend
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: "Friend ID is required" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const result = await db
      .collection<IFriend>("friends")
      .deleteOne({ _id: new ObjectId(id) as any });

    if (!result.deletedCount) {
      return NextResponse.json({ error: "Friend not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: "Friend deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting friend:", error);
    return NextResponse.json(
      { error: "Failed to delete friend" },
      { status: 500 }
    );
  }
}
