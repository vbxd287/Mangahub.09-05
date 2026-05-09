package routes

import (
	"mangahub/config"
	"mangahub/models"
	"net/http"

	"github.com/gin-gonic/gin"
)

type LoginInput struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

func AuthRoutes(r *gin.Engine) {

	auth := r.Group("/auth")
	{
		auth.POST("/login", func(c *gin.Context) {

			var input LoginInput

			if err := c.ShouldBindJSON(&input); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{
					"error": "Invalid input",
				})
				return
			}

			var user models.User

			result := config.DB.Where(
				"username = ? AND password = ?",
				input.Username,
				input.Password,
			).First(&user)

			if result.Error != nil {
				c.JSON(http.StatusUnauthorized, gin.H{
					"error": "Invalid username or password",
				})
				return
			}

			c.JSON(http.StatusOK, gin.H{
				"message": "Login success",
				"token":   "fake-jwt-token",
				"user":    user,
			})
		})
	}
}
